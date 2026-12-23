-- KTCG CTF: skema lengkap.
-- Prinsip: pemain TIDAK punya akses langsung ke tabel (kecuali settings & announcements).
-- Semua aksi pemain lewat fungsi RPC; tabel lain hanya terbuka untuk admin via RLS.

create schema if not exists private;

-- ───────────────────────── Tabel ─────────────────────────

create table public.settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'KTCG CTF' check (length(name) between 1 and 60),
  tagline text not null default 'Belajar hacking dengan praktik langsung.' check (length(tagline) <= 200),
  home_md text not null default '',
  rules_md text not null default '',
  flag_format text not null default 'ktcg{...}',
  starts_at timestamptz,
  ends_at timestamptz,
  freeze_at timestamptz,
  paused boolean not null default false,
  registration_open boolean not null default true,
  team_mode boolean not null default false,
  max_team_size int not null default 4 check (max_team_size between 1 and 50),
  scoreboard text not null default 'public' check (scoreboard in ('public', 'users', 'hidden')),
  wrong_per_minute int not null default 10 check (wrong_per_minute between 1 and 1000),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
insert into public.settings (id) values (1);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and length(name) between 2 and 32),
  captain_id uuid,
  invite_code text not null unique default encode(extensions.gen_random_bytes(9), 'hex'),
  banned boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index teams_name_key on public.teams (lower(name));

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_.-]{3,24}$'),
  role text not null default 'player' check (role in ('player', 'admin')),
  bio text not null default '' check (length(bio) <= 300),
  website text not null default '' check (website = '' or (website ~* '^https?://' and length(website) <= 200)),
  team_id uuid references public.teams (id) on delete set null,
  banned boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_team_idx on public.profiles (team_id);
alter table public.teams add foreign key (captain_id) references public.profiles (id) on delete set null;
create index teams_captain_idx on public.teams (captain_id);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 100),
  category text not null check (length(category) between 1 and 40),
  description text not null default '',
  author text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard', 'insane')),
  connection_info text not null default '',
  scoring text not null default 'dynamic' check (scoring in ('static', 'dynamic')),
  initial int not null default 500 check (initial >= 0),
  minimum int not null default 100 check (minimum >= 0),
  decay int not null default 30 check (decay > 0),
  decay_fn text not null default 'quadratic' check (decay_fn in ('quadratic', 'linear')),
  first_blood_bonus int not null default 0 check (first_blood_bonus >= 0),
  max_attempts int not null default 0 check (max_attempts >= 0),
  requires uuid[] not null default '{}',
  files jsonb not null default '[]' check (jsonb_typeof(files) = 'array'), -- [{name, path, size}]
  state text not null default 'hidden' check (state in ('hidden', 'visible')),
  release_at timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now(),
  check (scoring = 'static' or minimum <= initial)
);

create table public.flags (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  kind text not null default 'exact' check (kind in ('exact', 'regex')),
  value text not null check (length(value) between 1 and 500),
  ignore_case boolean not null default false
);
create index flags_challenge_idx on public.flags (challenge_id);

create table public.hints (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  content text not null,
  cost int not null default 0 check (cost >= 0),
  position int not null default 0
);
create index hints_challenge_idx on public.hints (challenge_id);

-- account_id = id user (mode individu) atau id tim (mode tim).
create table public.submissions (
  id bigint generated always as identity primary key,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  account_id uuid not null,
  provided text not null,
  correct boolean not null,
  created_at timestamptz not null default now()
);
create index submissions_account_idx on public.submissions (account_id, created_at desc);
create index submissions_challenge_idx on public.submissions (challenge_id);
create index submissions_user_idx on public.submissions (user_id);

create table public.solves (
  id bigint generated always as identity primary key,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  account_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (challenge_id, account_id)
);
create index solves_account_idx on public.solves (account_id);
create index solves_user_idx on public.solves (user_id);

create table public.hint_unlocks (
  hint_id uuid not null references public.hints (id) on delete cascade,
  account_id uuid not null,
  user_id uuid references public.profiles (id) on delete set null,
  cost int not null,
  created_at timestamptz not null default now(),
  primary key (hint_id, account_id)
);
create index hint_unlocks_account_idx on public.hint_unlocks (account_id);
create index hint_unlocks_user_idx on public.hint_unlocks (user_id);

create table public.awards (
  id bigint generated always as identity primary key,
  account_id uuid not null,
  points int not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index awards_account_idx on public.awards (account_id);

create table public.announcements (
  id bigint generated always as identity primary key,
  title text not null check (length(title) between 1 and 120),
  body text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────────────────── Helper privat ─────────────────────────

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and role = 'admin' and not banned);
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Khusus admin.' using errcode = '42501'; end if;
end $$;

-- Akun yang tampil di papan skor.
create view private.accounts as
  select p.id, p.username as name from public.profiles p, public.settings s
   where not s.team_mode and not p.banned and not p.hidden and p.role = 'player'
  union all
  select t.id, t.name from public.teams t, public.settings s
   where s.team_mode and not t.banned and not t.hidden;

-- Akun pemanggil. NULL bila belum login / belum punya tim. Tidak mengecek ban.
create function private.my_account() returns uuid
language sql stable security definer set search_path = '' as $$
  select case when s.team_mode then p.team_id else p.id end
  from public.profiles p, public.settings s where p.id = (select auth.uid());
$$;

-- Batas waktu data yang boleh dilihat publik (freeze). Admin selalu melihat data langsung.
create function private.cutoff() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case when freeze_at is not null and now() >= freeze_at and not private.is_admin()
              then freeze_at else 'infinity'::timestamptz end
  from public.settings;
$$;

create function private.has_started() returns boolean
language sql stable security definer set search_path = '' as $$
  select starts_at is null or now() >= starts_at from public.settings;
$$;

create function private.calc_value(p_scoring text, p_fn text, p_initial int, p_minimum int, p_decay int, p_solves bigint)
returns int language sql immutable set search_path = '' as $$
  select case
    when p_scoring = 'static' then p_initial
    when p_fn = 'linear' then
      greatest(p_minimum, p_initial - p_decay * greatest(p_solves - 1, 0))::int
    else greatest(p_minimum, ceil(
      (p_minimum - p_initial)::numeric / (p_decay::numeric * p_decay)
      * greatest(p_solves - 1, 0) * greatest(p_solves - 1, 0) + p_initial))::int
  end;
$$;

create function private.challenge_values(p_cutoff timestamptz)
returns table (challenge_id uuid, solves bigint, value int)
language sql stable security definer set search_path = '' as $$
  select c.id, coalesce(n.n, 0),
         private.calc_value(c.scoring, c.decay_fn, c.initial, c.minimum, c.decay, coalesce(n.n, 0))
  from public.challenges c
  left join (select s.challenge_id, count(*) n
             from public.solves s join private.accounts a on a.id = s.account_id
             where s.created_at <= p_cutoff group by 1) n on n.challenge_id = c.id;
$$;

-- Satu sumber kebenaran untuk poin: solve, first blood, award, biaya hint.
create function private.score_events(p_value_cutoff timestamptz, p_cutoff timestamptz)
returns table (account_id uuid, points int, at timestamptz, kind text, challenge_id uuid)
language sql stable security definer set search_path = '' as $$
  select s.account_id, v.value, s.created_at, 'solve', s.challenge_id
    from public.solves s join private.challenge_values(p_value_cutoff) v on v.challenge_id = s.challenge_id
   where s.created_at <= p_cutoff
  union all
  select b.account_id, c.first_blood_bonus, b.created_at, 'blood', c.id
    from (select distinct on (s.challenge_id) s.challenge_id, s.account_id, s.created_at
            from public.solves s join private.accounts a on a.id = s.account_id
           order by s.challenge_id, s.created_at, s.id) b
    join public.challenges c on c.id = b.challenge_id
   where b.created_at <= p_cutoff
  union all
  select w.account_id, w.points, w.created_at, 'award', null from public.awards w where w.created_at <= p_cutoff
  union all
  select u.account_id, -u.cost, u.created_at, 'hint', h.challenge_id
    from public.hint_unlocks u join public.hints h on h.id = u.hint_id
   where u.cost > 0 and u.created_at <= p_cutoff;
$$;

-- Skor akun sendiri: semua solve sendiri dihitung, tapi nilai soal ikut data yang terlihat (freeze).
create function private.own_score(p_account uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(points), 0)::int
  from private.score_events(private.cutoff(), 'infinity') where account_id = p_account;
$$;

create function private.unlocked(p_requires uuid[], p_account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from unnest(p_requires) r
    join public.challenges c on c.id = r           -- prasyarat yang sudah dihapus diabaikan
    where not exists (select 1 from public.solves s where s.challenge_id = r and s.account_id = p_account));
$$;

-- Bolehkah pemanggil membuka isi soal ini?
create function private.can_open(p_challenge uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.challenges c, public.profiles p
    where c.id = p_challenge and p.id = (select auth.uid()) and not p.banned
      and private.has_started() and c.state = 'visible'
      and (c.release_at is null or c.release_at <= now())
      and private.unlocked(c.requires, private.my_account()));
$$;

create function private.can_read_file(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  return private.can_open(split_part(p_path, '/', 1)::uuid);
exception when invalid_text_representation then return false;
end $$;

create function private.require_scoreboard() returns void
language plpgsql stable security definer set search_path = '' as $$
declare v text := (select scoreboard from public.settings);
begin
  if private.is_admin() or v = 'public' or (v = 'users' and auth.uid() is not null) then return; end if;
  raise exception '%', case v when 'users' then 'Masuk dulu untuk melihat papan skor.'
                               else 'Papan skor sedang disembunyikan panitia.' end;
end $$;

-- Validasi umum sebelum aksi kompetisi; mengembalikan account_id dan mengunci akun tsb.
create function private.require_player() returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.settings; p public.profiles; acc uuid;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then raise exception 'Masuk dulu.'; end if;
  if p.banned then raise exception 'Akunmu diblokir.'; end if;
  select * into s from public.settings;
  if s.starts_at is not null and now() < s.starts_at then raise exception 'Kompetisi belum dimulai.'; end if;
  if s.ends_at is not null and now() >= s.ends_at then raise exception 'Kompetisi sudah berakhir.'; end if;
  if s.paused then raise exception 'Kompetisi sedang dijeda panitia.'; end if;
  if s.team_mode then
    if p.team_id is null then raise exception 'Gabung atau buat tim dulu.'; end if;
    if (select banned from public.teams where id = p.team_id) then raise exception 'Timmu diblokir.'; end if;
    acc := p.team_id;
  else
    acc := p.id;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(acc::text, 0));
  return acc;
end $$;

create function private.team_has_activity(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.submissions where account_id = p_team)
      or exists (select 1 from public.hint_unlocks where account_id = p_team);
$$;

-- ───────────────────────── Trigger ─────────────────────────

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if not (select registration_open from public.settings) then
    raise exception 'Pendaftaran ditutup';
  end if;
  -- User yang dibuat dari dashboard Supabase tidak membawa username.
  if v_name = '' then v_name := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10); end if;
  insert into public.profiles (id, username) values (new.id, v_name);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.cleanup_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.solves where account_id = old.id;
  delete from public.submissions where account_id = old.id;
  delete from public.hint_unlocks where account_id = old.id;
  delete from public.awards where account_id = old.id;
  return old;
end $$;
create trigger zz_cleanup after delete on public.teams for each row execute function private.cleanup_account();
create trigger zz_cleanup after delete on public.profiles for each row execute function private.cleanup_account();

-- Bila kapten pergi/dihapus, anggota tertua menggantikan.
create function private.fix_captain() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.team_id is not null and (tg_op = 'DELETE' or new.team_id is distinct from old.team_id) then
    update public.teams t
       set captain_id = (select id from public.profiles where team_id = t.id order by created_at limit 1)
     where t.id = old.team_id and (t.captain_id is null or t.captain_id = old.id);
  end if;
  return null;
end $$;
create trigger zz_fix_captain after delete or update of team_id on public.profiles
  for each row execute function private.fix_captain();

create function private.guard_team_mode() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.team_mode is distinct from old.team_mode and (
       exists (select 1 from public.submissions) or exists (select 1 from public.hint_unlocks)
       or exists (select 1 from public.awards)) then
    raise exception 'Mode tim tidak bisa diganti saat sudah ada submission, hint, atau award. Reset progres dulu.';
  end if;
  return new;
end $$;
create trigger guard_team_mode before update on public.settings
  for each row execute function private.guard_team_mode();

-- Regex rusak jangan sampai tersimpan.
create function private.check_flag() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind = 'regex' then
    begin perform '' ~ new.value;
    exception when invalid_regular_expression then raise exception 'Regex flag tidak valid: %', new.value;
    end;
  end if;
  return new;
end $$;
create trigger check_flag before insert or update on public.flags
  for each row execute function private.check_flag();

-- ───────────────────────── RPC pemain ─────────────────────────

create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(btrim(p_username)));
$$;

create function public.get_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(s) || jsonb_build_object(
    'now', now(),
    'frozen', s.freeze_at is not null and now() >= s.freeze_at,
    'accounts', (select count(*) from private.accounts),
    'challenges', case when private.has_started() then
      (select count(*) from public.challenges where state = 'visible' and (release_at is null or release_at <= now())) end)
  from public.settings s;
$$;

create function public.me() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'username', p.username, 'role', p.role, 'banned', p.banned, 'bio', p.bio, 'website', p.website,
    'account_id', private.my_account(),
    'score', private.own_score(private.my_account()),
    'team', (select jsonb_build_object('id', t.id, 'name', t.name, 'invite_code', t.invite_code,
               'captain_id', t.captain_id, 'banned', t.banned, 'locked', private.team_has_activity(t.id),
               'members', (select jsonb_agg(jsonb_build_object('id', m.id, 'username', m.username) order by m.created_at)
                           from public.profiles m where m.team_id = t.id))
             from public.teams t where t.id = p.team_id))
  from public.profiles p where p.id = auth.uid();
$$;

create function public.update_profile(p_bio text, p_website text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu.'; end if;
  if length(p_bio) > 300 then raise exception 'Bio maksimal 300 karakter.'; end if;
  if btrim(p_website) <> '' and btrim(p_website) !~* '^https?://' then
    raise exception 'Website harus diawali http:// atau https://'; end if;
  update public.profiles set bio = btrim(p_bio), website = btrim(p_website) where id = auth.uid();
end $$;

create function public.list_challenges() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_admin boolean := private.is_admin(); v_acc uuid := private.my_account();
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk melihat soal.'; end if;
  if (select banned from public.profiles where id = auth.uid()) then raise exception 'Akunmu diblokir.'; end if;
  if not v_admin and not private.has_started() then return '[]'; end if;
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', c.id, 'title', c.title, 'category', c.category, 'difficulty', c.difficulty,
        'value', v.value, 'solves', v.solves, 'scoring', c.scoring,
        'solved', mine.created_at is not null, 'solved_at', mine.created_at,
        'state', c.state, 'locked', not x.open,
        'requires', (select coalesce(jsonb_agg(r.title), '[]') from public.challenges r
                      where r.id = any (c.requires) and r.state = 'visible'
                        and not exists (select 1 from public.solves s where s.challenge_id = r.id and s.account_id = v_acc)))
      || case when x.open then jsonb_build_object(
        'description', c.description, 'author', c.author, 'connection_info', c.connection_info,
        'files', c.files, 'first_blood_bonus', c.first_blood_bonus, 'max_attempts', c.max_attempts,
        'attempts', (select count(*) from public.submissions s
                      where s.challenge_id = c.id and s.account_id = v_acc and not s.correct),
        'hints', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'cost', h.cost,
                    'content', case when v_admin or u.hint_id is not null then h.content end)
                    order by h.position, h.id), '[]')
                  from public.hints h
                  left join public.hint_unlocks u on u.hint_id = h.id and u.account_id = v_acc
                  where h.challenge_id = c.id)) else '{}' end
      order by c.category, c.position, v.value, c.title)
    from public.challenges c
    join private.challenge_values(private.cutoff()) v on v.challenge_id = c.id
    left join public.solves mine on mine.challenge_id = c.id and mine.account_id = v_acc
    cross join lateral (select v_admin or private.unlocked(c.requires, v_acc) as open) x
    where v_admin or (c.state = 'visible' and (c.release_at is null or c.release_at <= now()))
  ), '[]');
end $$;

-- status: correct | incorrect | already_solved | rate_limited | no_attempts | admin_correct | admin_incorrect
create function public.submit_flag(p_challenge uuid, p_flag text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_flag text := btrim(p_flag); c public.challenges; v_acc uuid; v_ok boolean; v_wrong int; v_limit int; v_admin boolean := private.is_admin();
begin
  if v_flag is null or v_flag = '' then raise exception 'Flag masih kosong.'; end if;
  if length(v_flag) > 500 then raise exception 'Flag terlalu panjang.'; end if;
  if not v_admin then v_acc := private.require_player(); end if;
  if not private.can_open(p_challenge) then raise exception 'Soal tidak tersedia.'; end if;
  select * into c from public.challenges where id = p_challenge;
  if not found then raise exception 'Soal tidak tersedia.'; end if;

  if not v_admin then
    if exists (select 1 from public.solves where challenge_id = c.id and account_id = v_acc) then
      return jsonb_build_object('status', 'already_solved');
    end if;
    select wrong_per_minute into v_limit from public.settings;
    if (select count(*) from public.submissions
         where account_id = v_acc and not correct and created_at > now() - interval '1 minute') >= v_limit then
      return jsonb_build_object('status', 'rate_limited');
    end if;
    select count(*) into v_wrong from public.submissions
     where challenge_id = c.id and account_id = v_acc and not correct;
    if c.max_attempts > 0 and v_wrong >= c.max_attempts then
      return jsonb_build_object('status', 'no_attempts');
    end if;
  end if;

  select exists (
    select 1 from public.flags f where f.challenge_id = c.id and case
      when f.kind = 'exact' and f.ignore_case then lower(f.value) = lower(v_flag)
      when f.kind = 'exact' then f.value = v_flag
      when f.ignore_case then v_flag ~* ('^(?:' || f.value || ')$')
      else v_flag ~ ('^(?:' || f.value || ')$') end) into v_ok;

  -- Admin hanya mengetes; tidak pernah masuk skor.
  if v_admin then
    return jsonb_build_object('status', case when v_ok then 'admin_correct' else 'admin_incorrect' end);
  end if;

  insert into public.submissions (challenge_id, user_id, account_id, provided, correct)
  values (c.id, auth.uid(), v_acc, v_flag, v_ok);
  if v_ok then
    insert into public.solves (challenge_id, user_id, account_id) values (c.id, auth.uid(), v_acc);
    return jsonb_build_object('status', 'correct');
  end if;
  return jsonb_build_object('status', 'incorrect',
    'left', case when c.max_attempts > 0 then c.max_attempts - v_wrong - 1 end);
end $$;

create function public.unlock_hint(p_hint uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare h public.hints; v_acc uuid;
begin
  if private.is_admin() then return (select content from public.hints where id = p_hint); end if;
  v_acc := private.require_player();
  select * into h from public.hints where id = p_hint;
  if not found or not private.can_open(h.challenge_id) then raise exception 'Hint tidak tersedia.'; end if;
  if not exists (select 1 from public.hint_unlocks where hint_id = h.id and account_id = v_acc) then
    if h.cost > 0 and private.own_score(v_acc) < h.cost then
      raise exception 'Poinmu belum cukup untuk membuka hint ini.'; end if;
    insert into public.hint_unlocks (hint_id, account_id, user_id, cost) values (h.id, v_acc, auth.uid(), h.cost);
  end if;
  return h.content;
end $$;

create function public.challenge_solvers(p_challenge uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_scoreboard();
  if not private.can_open(p_challenge) then raise exception 'Soal tidak tersedia.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'at', q.created_at) order by q.created_at, q.sid)
    from (select a.id, a.name, s.created_at, s.id sid
            from public.solves s join private.accounts a on a.id = s.account_id
           where s.challenge_id = p_challenge and s.created_at <= private.cutoff()
           order by s.created_at, s.id limit 200) q), '[]');
end $$;

create function private.ranking(p_cutoff timestamptz)
returns table (rank bigint, id uuid, name text, score bigint, solves bigint, last_solve timestamptz)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by sum(e.points) desc, max(e.at) filter (where e.kind = 'solve') asc nulls last, a.name),
         a.id, a.name, sum(e.points), count(*) filter (where e.kind = 'solve'),
         max(e.at) filter (where e.kind = 'solve')
  from private.score_events(p_cutoff, p_cutoff) e join private.accounts a on a.id = e.account_id
  group by a.id, a.name;
$$;

create function public.get_scoreboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_cut timestamptz := private.cutoff(); v_rows jsonb; v_events jsonb;
begin
  perform private.require_scoreboard();
  select coalesce(jsonb_agg(to_jsonb(r) order by r.rank), '[]') into v_rows
    from (select * from private.ranking(v_cut) order by rank limit 1000) r;
  -- Riwayat poin 8 besar untuk grafik.
  select coalesce(jsonb_agg(jsonb_build_object('id', e.account_id, 'points', e.points, 'at', e.at) order by e.at), '[]')
    into v_events from private.score_events(v_cut, v_cut) e
   where e.points <> 0 and e.account_id in
     (select (x ->> 'id')::uuid from jsonb_array_elements(v_rows) x where (x ->> 'rank')::int <= 8);
  return jsonb_build_object('rows', v_rows, 'events', v_events);
end $$;

create function public.get_account(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_own boolean := p_id is not distinct from private.my_account();
  v_cut timestamptz := private.cutoff(); v_team boolean := (select team_mode from public.settings); v jsonb; v_name text;
begin
  if not v_own then perform private.require_scoreboard(); end if;
  select name into v_name from private.accounts where id = p_id;
  if v_name is null and (v_own or private.is_admin()) then
    select case when v_team then (select name from public.teams where id = p_id)
                else (select username from public.profiles where id = p_id) end into v_name;
  end if;
  if v_name is null then return null; end if;
  select jsonb_build_object('id', p_id, 'name', v_name, 'team', v_team,
    'rank', (select r.rank from private.ranking(v_cut) r where r.id = p_id),
    'members', case when v_team then (select coalesce(jsonb_agg(username order by created_at), '[]')
                                        from public.profiles where team_id = p_id) end,
    'bio', case when not v_team then (select bio from public.profiles where id = p_id) end,
    'website', case when not v_team then (select website from public.profiles where id = p_id) end,
    'score', coalesce(sum(e.points), 0),
    'events', coalesce(jsonb_agg(jsonb_build_object('kind', e.kind, 'points', e.points, 'at', e.at,
        'title', c.title, 'category', c.category) order by e.at desc) filter (where e.kind <> 'blood' or e.points > 0), '[]'),
    'bloods', count(*) filter (where e.kind = 'blood')) into v
  from private.score_events(v_cut, case when v_own then 'infinity' else v_cut end) e
  left join public.challenges c on c.id = e.challenge_id
  where e.account_id = p_id;
  return v;
end $$;

-- ───────────────────────── RPC tim ─────────────────────────

create function private.require_teamless() returns void
language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  if not (select team_mode from public.settings) then raise exception 'Kompetisi ini tidak memakai tim.'; end if;
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Masuk dulu.'; end if;
  if p.banned then raise exception 'Akunmu diblokir.'; end if;
  if p.role = 'admin' then raise exception 'Admin tidak bisa ikut tim.'; end if;
  if p.team_id is not null then raise exception 'Kamu sudah punya tim.'; end if;
end $$;

create function public.create_team(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text := btrim(p_name);
begin
  perform private.require_teamless();
  if v_name is null or length(v_name) not between 2 and 32 then raise exception 'Nama tim harus 2–32 karakter.'; end if;
  if exists (select 1 from public.teams where lower(name) = lower(v_name)) then raise exception 'Nama tim sudah dipakai.'; end if;
  insert into public.teams (name, captain_id) values (v_name, auth.uid()) returning id into v_id;
  update public.profiles set team_id = v_id where id = auth.uid();
end $$;

create function public.join_team(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  perform private.require_teamless();
  select * into t from public.teams where invite_code = lower(btrim(p_code)) for update;
  if not found then raise exception 'Kode undangan tidak ditemukan.'; end if;
  if t.banned then raise exception 'Tim ini diblokir.'; end if;
  if (select count(*) from public.profiles where team_id = t.id) >= (select max_team_size from public.settings) then
    raise exception 'Tim sudah penuh.'; end if;
  update public.profiles set team_id = t.id where id = auth.uid();
end $$;

-- p_user = diri sendiri → keluar; anggota lain → kapten mengeluarkan.
create function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_team uuid; v_captain uuid;
begin
  select t.id, t.captain_id into v_team, v_captain
    from public.profiles p join public.teams t on t.id = p.team_id where p.id = auth.uid();
  if v_team is null then raise exception 'Kamu belum punya tim.'; end if;
  if p_user <> auth.uid() and v_captain is distinct from auth.uid() then raise exception 'Hanya kapten yang bisa mengeluarkan anggota.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_team::text, 0));
  if private.team_has_activity(v_team) then
    raise exception 'Susunan tim terkunci karena tim sudah mulai mengerjakan soal. Hubungi panitia.'; end if;
  update public.profiles set team_id = null where id = p_user and team_id = v_team;
  delete from public.teams t where t.id = v_team and not exists (select 1 from public.profiles where team_id = t.id);
end $$;

create function public.rotate_invite() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.teams set invite_code = encode(extensions.gen_random_bytes(9), 'hex') where captain_id = auth.uid();
  if not found then raise exception 'Hanya kapten yang bisa mengganti kode.'; end if;
end $$;

-- ───────────────────────── RPC admin ─────────────────────────

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles where role = 'player'),
    'teams', (select count(*) from public.teams),
    'challenges', (select count(*) from public.challenges),
    'visible', (select count(*) from public.challenges where state = 'visible'),
    'submissions', (select count(*) from public.submissions),
    'correct', (select count(*) from public.submissions where correct),
    'per_challenge', (select coalesce(jsonb_agg(q order by q.solves desc, q.title), '[]') from (
      select c.id, c.title, c.category, c.state, v.solves, v.value,
             (select count(*) from public.submissions s where s.challenge_id = c.id and not s.correct) wrong,
             not exists (select 1 from public.flags f where f.challenge_id = c.id) no_flag
        from public.challenges c join private.challenge_values('infinity') v on v.challenge_id = c.id) q));
end $$;

create function public.admin_users(p_search text default '', p_limit int default 50, p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'total', (select count(*) from public.profiles p join auth.users u on u.id = p.id
               where strpos(lower(p.username || ' ' || coalesce(u.email, '')), lower(p_search)) > 0),
    'rows', (select coalesce(jsonb_agg(q order by q.created_at desc), '[]') from (
      select p.id, p.username, p.role, p.banned, p.hidden, p.created_at, u.email, u.email_confirmed_at is not null confirmed,
             p.team_id, t.name team
        from public.profiles p join auth.users u on u.id = p.id left join public.teams t on t.id = p.team_id
       where strpos(lower(p.username || ' ' || coalesce(u.email, '')), lower(p_search)) > 0
       order by p.created_at desc limit least(p_limit, 200) offset p_offset) q));
end $$;

create function public.admin_submissions(p_search text default '', p_correct boolean default null, p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (with f as (
      select s.id, s.provided, s.correct, s.created_at, s.account_id, s.challenge_id, c.title, p.username, t.name team,
             s.correct and exists (select 1 from public.solves v where v.challenge_id = s.challenge_id and v.account_id = s.account_id) counted
        from public.submissions s join public.challenges c on c.id = s.challenge_id
        left join public.profiles p on p.id = s.user_id left join public.teams t on t.id = s.account_id
       where (p_correct is null or s.correct = p_correct)
         and strpos(lower(concat_ws(' ', c.title, p.username, t.name, s.provided)), lower(p_search)) > 0)
    select jsonb_build_object('total', (select count(*) from f),
      'rows', (select coalesce(jsonb_agg(q order by q.id desc), '[]')
                 from (select * from f order by id desc limit least(p_limit, 200) offset p_offset) q)));
end $$;

create function public.admin_awards() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'accounts', (select coalesce(jsonb_agg(a order by lower(a.name)), '[]') from private.accounts a),
    'rows', (select coalesce(jsonb_agg(q order by q.id desc), '[]') from (
      select w.*, coalesce(t.name, p.username, '(tidak ada)') name from public.awards w
        left join public.teams t on t.id = w.account_id left join public.profiles p on p.id = w.account_id) q));
end $$;

create function public.admin_revoke_solve(p_challenge uuid, p_account uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  delete from public.solves where challenge_id = p_challenge and account_id = p_account;
end $$;

create function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'Tidak bisa menghapus akun sendiri.'; end if;
  delete from auth.users where id = p_user;
end $$;

-- Simpan soal + flag + hint secara atomik. ID hint dipertahankan supaya pembelian hint tidak hilang.
create function public.admin_save_challenge(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.challenges; v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
begin
  perform private.require_admin();
  r := jsonb_populate_record(null::public.challenges, p);
  if v_id = any (coalesce(r.requires, '{}')) then raise exception 'Soal tidak bisa menjadi prasyarat dirinya sendiri.'; end if;
  insert into public.challenges as c (id, title, category, description, author, difficulty, connection_info, scoring,
      initial, minimum, decay, decay_fn, first_blood_bonus, max_attempts, requires, files, state, release_at, position)
  values (v_id, btrim(r.title), btrim(r.category), coalesce(r.description, ''), coalesce(r.author, ''),
      coalesce(r.difficulty, 'medium'), coalesce(r.connection_info, ''), coalesce(r.scoring, 'dynamic'),
      coalesce(r.initial, 500), coalesce(r.minimum, 100), coalesce(r.decay, 30), coalesce(r.decay_fn, 'quadratic'),
      coalesce(r.first_blood_bonus, 0), coalesce(r.max_attempts, 0), coalesce(r.requires, '{}'),
      coalesce(r.files, '[]'), coalesce(r.state, 'hidden'), r.release_at, coalesce(r.position, 0))
  on conflict (id) do update set (title, category, description, author, difficulty, connection_info, scoring, initial,
      minimum, decay, decay_fn, first_blood_bonus, max_attempts, requires, files, state, release_at, position)
    = (excluded.title, excluded.category, excluded.description, excluded.author, excluded.difficulty,
      excluded.connection_info, excluded.scoring, excluded.initial, excluded.minimum, excluded.decay, excluded.decay_fn,
      excluded.first_blood_bonus, excluded.max_attempts, excluded.requires, excluded.files, excluded.state,
      excluded.release_at, excluded.position);

  delete from public.flags where challenge_id = v_id;
  insert into public.flags (challenge_id, kind, value, ignore_case)
  select v_id, coalesce(f ->> 'kind', 'exact'), btrim(f ->> 'value'), coalesce((f ->> 'ignore_case')::boolean, false)
    from jsonb_array_elements(coalesce(p -> 'flags', '[]')) f where btrim(coalesce(f ->> 'value', '')) <> '';

  delete from public.hints where challenge_id = v_id and id not in (
    select (h ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'hints', '[]')) h where h ->> 'id' is not null);
  insert into public.hints as t (id, challenge_id, content, cost, position)
  select coalesce((h ->> 'id')::uuid, gen_random_uuid()), v_id, h ->> 'content', coalesce((h ->> 'cost')::int, 0), n
    from jsonb_array_elements(coalesce(p -> 'hints', '[]')) with ordinality x (h, n)
   where btrim(coalesce(h ->> 'content', '')) <> ''
  on conflict (id) do update set content = excluded.content, cost = excluded.cost, position = excluded.position
   where t.challenge_id = v_id;
  return v_id;
end $$;

create function public.admin_reset_progress() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  -- "where true": Supabase menolak DELETE tanpa WHERE.
  delete from public.solves where true;
  delete from public.submissions where true;
  delete from public.hint_unlocks where true;
  delete from public.awards where true;
end $$;

-- ───────────────────────── Hak akses ─────────────────────────

do $$ declare t text; begin
  foreach t in array array['settings','teams','profiles','challenges','flags','hints','submissions','solves','hint_unlocks','awards','announcements'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy admin_all on public.%I to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;
grant select on public.settings, public.announcements to anon;
create policy read_all on public.settings for select to anon, authenticated using (true);
create policy read_all on public.announcements for select to anon, authenticated using (true);

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema private to authenticated;   -- diperlukan policy RLS; schema ini tidak diekspos API
grant execute on function private.is_admin(), private.can_read_file(text) to authenticated;
grant execute on function
  public.username_available(text), public.get_config(), public.get_scoreboard(), public.get_account(uuid) to anon, authenticated;
grant execute on function
  public.me(), public.update_profile(text, text), public.list_challenges(), public.submit_flag(uuid, text),
  public.unlock_hint(uuid), public.challenge_solvers(uuid), public.create_team(text), public.join_team(text),
  public.remove_member(uuid), public.rotate_invite(), public.admin_stats(), public.admin_users(text, int, int),
  public.admin_submissions(text, boolean, int, int), public.admin_awards(), public.admin_revoke_solve(uuid, uuid),
  public.admin_delete_user(uuid), public.admin_save_challenge(jsonb), public.admin_reset_progress() to authenticated;

-- ───────────────────────── Storage & realtime ─────────────────────────

insert into storage.buckets (id, name, public) values ('challenge-files', 'challenge-files', false) on conflict do nothing;
create policy "ctf files read" on storage.objects for select to authenticated
  using (bucket_id = 'challenge-files' and private.can_read_file(name));
create policy "ctf files admin" on storage.objects to authenticated
  using (bucket_id = 'challenge-files' and (select private.is_admin()))
  with check (bucket_id = 'challenge-files' and (select private.is_admin()));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.announcements;
  end if;
end $$;
