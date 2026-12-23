-- Profil publik, foto profil, teman, scoreboard khusus peserta yang login, dan role berupa pilihan.
-- Jalankan sekali setelah 20261223000000_init.sql. Aman bila tidak sengaja dijalankan ulang; data tidak dihapus.

-- ── Role jadi enum: di Table Editor muncul sebagai pilihan player/admin ──
do $$ begin
  if not exists (select 1 from pg_type where typname = 'user_role' and typnamespace = 'public'::regnamespace) then
    create type public.user_role as enum ('player', 'admin');
    drop view private.accounts;
    alter table public.profiles drop constraint if exists profiles_role_check;
    alter table public.profiles alter column role drop default;
    alter table public.profiles alter column role type public.user_role using role::public.user_role;
    alter table public.profiles alter column role set default 'player';
  end if;
end $$;

-- ── Foto profil lewat tautan ──
alter table public.profiles add column if not exists avatar_url text not null default '';
alter table public.profiles drop constraint if exists profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check
  check (avatar_url = '' or (avatar_url ~* '^https://[^\s"''<>\\]+$' and length(avatar_url) <= 500));

drop view if exists private.accounts;
create view private.accounts as
  select p.id, p.username as name, p.avatar_url as avatar from public.profiles p, public.settings s
   where not s.team_mode and not p.banned and not p.hidden and p.role = 'player'
  union all
  select t.id, t.name, '' from public.teams t, public.settings s
   where s.team_mode and not t.banned and not t.hidden;

-- ── Scoreboard hanya untuk yang sudah login ──
alter table public.settings drop constraint if exists settings_scoreboard_check;
update public.settings set scoreboard = 'users' where scoreboard = 'public';
alter table public.settings alter column scoreboard set default 'users';
alter table public.settings add constraint settings_scoreboard_check check (scoreboard in ('users', 'hidden'));

create or replace function private.require_scoreboard() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk melihat scoreboard.'; end if;
  if (select scoreboard from public.settings) = 'hidden' and not private.is_admin() then
    raise exception 'Scoreboard sedang disembunyikan panitia.'; end if;
end $$;
revoke execute on function public.get_scoreboard(), public.get_account(uuid) from anon;

drop function if exists private.ranking(timestamptz);
create function private.ranking(p_cutoff timestamptz)
returns table (rank bigint, id uuid, name text, avatar text, score bigint, solves bigint, last_solve timestamptz)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by sum(e.points) desc, max(e.at) filter (where e.kind = 'solve') asc nulls last, a.name),
         a.id, a.name, a.avatar, sum(e.points), count(*) filter (where e.kind = 'solve'),
         max(e.at) filter (where e.kind = 'solve')
  from private.score_events(p_cutoff, p_cutoff) e join private.accounts a on a.id = e.account_id
  group by a.id, a.name, a.avatar;
$$;
revoke all on function private.ranking(timestamptz) from public, anon, authenticated;

create or replace function public.challenge_solvers(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_scoreboard();
  if not private.can_open(p_challenge) then raise exception 'Soal tidak tersedia.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'avatar', q.avatar, 'at', q.created_at) order by q.created_at, q.sid)
    from (select a.id, a.name, a.avatar, s.created_at, s.id sid
            from public.solves s join private.accounts a on a.id = s.account_id
           where s.challenge_id = p_challenge and s.created_at <= private.cutoff()
           order by s.created_at, s.id limit 200) q), '[]');
end $$;

-- ── Teman ──
create table if not exists public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_key on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;
grant select, insert, update, delete on public.friendships to authenticated;
grant all on public.friendships to service_role;
drop policy if exists admin_all on public.friendships;
create policy admin_all on public.friendships to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create or replace function private.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Masuk dulu.'; end if;
  if (select banned from public.profiles where id = auth.uid()) then raise exception 'Akunmu diblokir.'; end if;
  return auth.uid();
end $$;

-- none | friends | incoming | outgoing | self
create or replace function private.friend_status(p_me uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when p_me = p_user then 'self' else coalesce((
    select case when accepted then 'friends' when requester = p_me then 'outgoing' else 'incoming' end
      from public.friendships where (requester, addressee) in ((p_me, p_user), (p_user, p_me))), 'none') end;
$$;

-- Kirim permintaan; bila orang itu sudah lebih dulu meminta, langsung jadi teman.
create or replace function public.friend_add(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user();
begin
  if p_user = v_me then raise exception 'Itu akunmu sendiri.'; end if;
  update public.friendships set accepted = true where requester = p_user and addressee = v_me;
  if found then return 'friends'; end if;
  if not exists (select 1 from public.profiles where id = p_user and not banned and not hidden) then raise exception 'Peserta tidak ditemukan.'; end if;
  if (select count(*) from public.friendships where requester = v_me and not accepted) >= 50 then
    raise exception 'Terlalu banyak permintaan yang belum dijawab. Batalkan sebagian dulu.'; end if;
  insert into public.friendships (requester, addressee) values (v_me, p_user) on conflict do nothing;
  return private.friend_status(v_me, p_user);
end $$;

-- Batalkan permintaan, tolak permintaan, atau hapus teman.
create or replace function public.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user();
begin
  delete from public.friendships where (requester, addressee) in ((v_me, p_user), (p_user, v_me));
end $$;

create or replace function public.list_friends() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := private.require_user(); v_team boolean := (select team_mode from public.settings);
  v_show boolean := private.is_admin() or (select scoreboard from public.settings) <> 'hidden';
begin
  return (
    with r as materialized (select * from private.ranking(private.cutoff()) where v_show),
    f as (select p.id, p.username, p.avatar_url avatar, private.friend_status(v_me, p.id) status, x.created_at,
                 t.name team, r.rank, case when v_show then coalesce(r.score, 0) end score, coalesce(r.solves, 0) solves
            from public.friendships x
            join public.profiles p on p.id = case when x.requester = v_me then x.addressee else x.requester end
            left join public.teams t on t.id = p.team_id and v_team
            left join r on r.id = case when v_team then p.team_id else p.id end
           where v_me in (x.requester, x.addressee) and not p.banned)
    select coalesce(jsonb_agg(to_jsonb(f) order by f.score desc nulls last, lower(f.username)), '[]') from f);
end $$;

create or replace function public.search_users(p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.require_user(); v_q text := lower(btrim(p_query));
begin
  if v_q is null or length(v_q) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(q order by q.pos, q.username), '[]') from (
    select p.id, p.username, p.avatar_url avatar, private.friend_status(v_me, p.id) status, strpos(lower(p.username), v_q) pos
      from public.profiles p
     where not p.banned and not p.hidden and p.id <> v_me and strpos(lower(p.username), v_q) > 0
     order by pos, p.username limit 20) q);
end $$;

-- ── Profil orang ──
create or replace function public.get_profile(p_username text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid(); v_admin boolean := private.is_admin(); p public.profiles; v_own boolean;
  v_team boolean := (select team_mode from public.settings); v_cut timestamptz := private.cutoff(); v_show boolean;
begin
  if v_me is null then raise exception 'Masuk dulu untuk melihat profil.'; end if;
  select * into p from public.profiles where lower(username) = lower(p_username);
  if not found then return null; end if;
  v_own := p.id = v_me;
  if (p.banned or p.hidden) and not v_own and not v_admin then return null; end if;
  v_show := v_own or v_admin or (select scoreboard from public.settings) <> 'hidden';
  return jsonb_build_object(
    'id', p.id, 'username', p.username, 'role', p.role, 'bio', p.bio, 'website', p.website, 'avatar', p.avatar_url,
    'created_at', p.created_at, 'status', private.friend_status(v_me, p.id), 'show', v_show,
    'friends', (select count(*) from public.friendships where accepted and p.id in (requester, addressee)),
    'team', (select jsonb_build_object('id', t.id, 'name', t.name) from public.teams t where v_team and t.id = p.team_id),
    'rank', case when v_show and not v_team then (select r.rank from private.ranking(v_cut) r where r.id = p.id) end,
    'score', case when v_show and not v_team then (
      select coalesce(sum(e.points), 0) from private.score_events(v_cut, case when v_own then 'infinity' else v_cut end) e where e.account_id = p.id) end,
    'solves', case when v_show then (
      select coalesce(jsonb_agg(jsonb_build_object('title', c.title, 'category', c.category, 'points', v.value, 'at', s.created_at,
               'blood', not exists (select 1 from public.solves o join private.accounts a on a.id = o.account_id
                                     where o.challenge_id = s.challenge_id and (o.created_at, o.id) < (s.created_at, s.id)))
             order by s.created_at desc), '[]')
        from public.solves s join public.challenges c on c.id = s.challenge_id
        join private.challenge_values(v_cut) v on v.challenge_id = c.id
       where s.user_id = p.id and (v_own or s.created_at <= v_cut)) end);
end $$;

drop function if exists public.update_profile(text, text);
create or replace function public.update_profile(p_bio text, p_website text, p_avatar text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user(); v_web text := btrim(coalesce(p_website, '')); v_av text := btrim(coalesce(p_avatar, ''));
begin
  if length(p_bio) > 300 then raise exception 'Bio maksimal 300 karakter.'; end if;
  if v_web <> '' and v_web !~* '^https?://' then raise exception 'Website harus diawali http:// atau https://'; end if;
  if v_av <> '' and (v_av !~* '^https://[^\s"''<>\\]+$' or length(v_av) > 500) then
    raise exception 'Tautan foto harus diawali https:// dan maksimal 500 karakter.'; end if;
  update public.profiles set bio = btrim(coalesce(p_bio, '')), website = v_web, avatar_url = v_av where id = v_me;
end $$;

create or replace function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'role', p.role, 'banned', p.banned, 'bio', p.bio, 'website', p.website,
    'avatar', p.avatar_url,
    'friend_requests', (select count(*) from public.friendships f join public.profiles r on r.id = f.requester
                         where f.addressee = p.id and not f.accepted and not r.banned),
    'account_id', private.my_account(),
    'score', private.own_score(private.my_account()),
    'team', (select jsonb_build_object('id', t.id, 'name', t.name, 'invite_code', t.invite_code,
               'captain_id', t.captain_id, 'banned', t.banned, 'locked', private.team_has_activity(t.id),
               'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'username', m.username, 'avatar', m.avatar_url) order by m.created_at)
                           from public.profiles m where m.team_id = t.id))
             from public.teams t where t.id = p.team_id))
  from public.profiles p where p.id = auth.uid();
$$;

revoke all on function private.require_user(), private.friend_status(uuid, uuid) from public, anon, authenticated;
revoke all on function public.friend_add(uuid), public.friend_remove(uuid), public.list_friends(), public.search_users(text),
  public.get_profile(text), public.update_profile(text, text, text) from public, anon, authenticated;
grant execute on function public.friend_add(uuid), public.friend_remove(uuid), public.list_friends(), public.search_users(text),
  public.get_profile(text), public.update_profile(text, text, text) to authenticated;
notify pgrst, 'reload schema';
