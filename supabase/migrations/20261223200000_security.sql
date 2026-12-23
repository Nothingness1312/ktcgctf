-- Perbaikan hasil audit keamanan. Jalankan setelah 20261223100000_social.sql. Aman dijalankan ulang; tidak mengubah data.
-- Hak akses fungsi tidak berubah karena semuanya "create or replace".

-- 1. Race: submit atau buka hint tepat saat dikeluarkan dari tim masih tercatat untuk tim itu.
create or replace function private.require_player() returns uuid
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
  -- Data di atas dibaca SEBELUM kunci didapat. Periksa lagi: bisa saja baru dikeluarkan dari tim atau diblokir.
  perform 1 from public.profiles where id = p.id and not banned and (not s.team_mode or team_id = acc);
  if not found then raise exception 'Status akun atau timmu baru saja berubah. Muat ulang halaman.'; end if;
  return acc;
end $$;

-- 2. Kapten yang diblokir tidak boleh lagi mengatur tim.
create or replace function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_team uuid; v_captain uuid;
begin
  select t.id, t.captain_id into v_team, v_captain
    from public.profiles p join public.teams t on t.id = p.team_id where p.id = auth.uid();
  if (select banned from public.profiles where id = auth.uid()) then raise exception 'Akunmu diblokir.'; end if;
  if v_team is null then raise exception 'Kamu belum punya tim.'; end if;
  if p_user <> auth.uid() and v_captain is distinct from auth.uid() then raise exception 'Hanya kapten yang bisa mengeluarkan anggota.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_team::text, 0));
  -- Periksa ulang setelah terkunci; susunan tim bisa berubah selagi menunggu.
  perform 1 from public.teams where id = v_team for update;
  if not exists (select 1 from public.profiles p join public.teams t on t.id = p.team_id
                  where p.id = auth.uid() and t.id = v_team and (p_user = p.id or t.captain_id = p.id)) then
    raise exception 'Susunan tim baru saja berubah. Muat ulang halaman.'; end if;
  if private.team_has_activity(v_team) then
    raise exception 'Susunan tim terkunci karena tim sudah mulai mengerjakan soal. Hubungi panitia.'; end if;
  update public.profiles set team_id = null where id = p_user and team_id = v_team;
  delete from public.teams t where t.id = v_team and not exists (select 1 from public.profiles where team_id = t.id);
end $$;

create or replace function public.rotate_invite() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.teams set invite_code = encode(extensions.gen_random_bytes(9), 'hex') where captain_id = auth.uid()
     and not exists (select 1 from public.profiles where id = auth.uid() and banned);
  if not found then raise exception 'Hanya kapten yang bisa mengganti kode.'; end if;
end $$;

-- 3. Judul prasyarat yang belum dirilis jangan ikut tampil.
create or replace function public.list_challenges() returns jsonb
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
                        and (r.release_at is null or r.release_at <= now())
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

-- 4. Race: batas 50 permintaan teman bisa dilewati dengan request serentak.
create or replace function public.friend_add(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.require_user();
begin
  if p_user = v_me then raise exception 'Itu akunmu sendiri.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('teman:' || v_me::text, 0));
  update public.friendships set accepted = true where requester = p_user and addressee = v_me;
  if found then return 'friends'; end if;
  if not exists (select 1 from public.profiles where id = p_user and not banned and not hidden) then raise exception 'Peserta tidak ditemukan.'; end if;
  if (select count(*) from public.friendships where requester = v_me and not accepted) >= 50 then
    raise exception 'Terlalu banyak permintaan yang belum dijawab. Batalkan sebagian dulu.'; end if;
  insert into public.friendships (requester, addressee) values (v_me, p_user) on conflict do nothing;
  return private.friend_status(v_me, p_user);
end $$;
