-- Kabar first blood ke Discord, tag role saat ada challenge baru, dan foto profil di daftar teman.
-- Jalankan setelah 20261225200000_webhook_flag_notice.sql. Aman dijalankan ulang; webhook yang tersimpan tidak berubah.

-- Role yang di-tag saat ada challenge baru. Kosongkan (null) untuk berhenti men-tag.
alter table private.webhook add column if not exists role_id text default '1494265451772121189' check (role_id ~ '^[0-9]{5,25}$');

create or replace function private.send_webhook_ping(p_role text, p_embed jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare w private.webhook;
begin
  select * into w from private.webhook where id = 1;
  if not found then return null; end if;
  -- Hanya role ini yang boleh ter-tag; @everyone di judul soal tidak akan berbunyi.
  return net.http_post(url := w.url, body := jsonb_build_object('embeds', jsonb_build_array(p_embed),
    'allowed_mentions', case when p_role is null then jsonb_build_object('parse', '[]'::jsonb)
      else jsonb_build_object('parse', '[]'::jsonb, 'roles', jsonb_build_array(p_role)) end)
    || case when p_role is null then '{}'::jsonb else jsonb_build_object('content', '<@&' || p_role || '>') end);
end $$;
revoke all on function private.send_webhook_ping(text, jsonb) from public, anon, authenticated;

create or replace function private.announce_challenge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_was boolean := false; v_first boolean; v_head text; v_changed text[] := '{}'; v_site text;
begin
  if new.state <> 'visible' or new.release_at > now() then return null; end if;
  insert into private.announced values (new.id) on conflict do nothing;
  v_first := found;
  if tg_op = 'UPDATE' then v_was := old.state = 'visible' and (old.release_at is null or old.release_at <= now()); end if;

  if v_first then v_head := 'Challenge baru';
  elsif not v_was then v_head := 'Challenge dibuka lagi';
  else
    v_changed := array_remove(array[
      case when new.title <> old.title then 'judul' end,
      case when new.category <> old.category then 'kategori' end,
      case when new.description <> old.description then 'deskripsi' end,
      case when new.connection_info <> old.connection_info then 'info koneksi' end,
      case when new.files <> old.files then 'file' end,
      case when new.difficulty <> old.difficulty then 'tingkat kesulitan' end,
      case when (new.scoring, new.initial, new.minimum, new.decay, new.decay_fn, new.first_blood_bonus)
        is distinct from (old.scoring, old.initial, old.minimum, old.decay, old.decay_fn, old.first_blood_bonus) then 'nilai' end], null);
    if cardinality(v_changed) = 0 then return null; end if;
    v_head := 'Challenge diperbarui';
  end if;

  -- Deskripsi sengaja tidak dikirim: soal berprasyarat isinya masih terkunci bagi sebagian peserta.
  select site into v_site from private.webhook where id = 1;
  perform private.send_webhook_ping(case when v_first then (select role_id from private.webhook where id = 1) end, jsonb_build_object(
    'author', jsonb_build_object('name', v_head), 'title', new.title, 'url', v_site || '/challenges?id=' || new.id,
    'color', case when v_was then 16756783 else 13238063 end,
    'description', case when v_was then 'Yang berubah: ' || array_to_string(v_changed, ', ') else
      E'**Flag yang ada di website target itu palsu.** Flag asli hanya dari admin: temukan celahnya, buka tiket di Discord, lalu admin memberi flag-nya.\n\nMengirim flag palsu = masuk Wall of Shame.' end,
    'fields', jsonb_build_array(
      jsonb_build_object('name', 'Kategori', 'value', new.category, 'inline', true),
      jsonb_build_object('name', 'Tingkat', 'value', case new.difficulty when 'easy' then 'Mudah' when 'medium' then 'Sedang' when 'hard' then 'Sulit' else 'Insane' end, 'inline', true),
      jsonb_build_object('name', 'Nilai', 'value', new.initial || case new.scoring when 'dynamic' then ' (dinamis)' else '' end, 'inline', true))));
  return null;
exception when others then
  -- Kabar yang gagal tidak boleh menggagalkan penyimpanan soal.
  raise warning 'webhook: %', sqlerrm;
  return null;
end $$;

-- First blood mengikuti aturan scoreboard: akun tersembunyi/diblokir tidak dihitung, freeze dan scoreboard tersembunyi dihormati.
create or replace function private.announce_first_blood() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text; c public.challenges; v_site text;
begin
  -- Dua solve bersamaan pada soal yang sama harus antre, supaya hanya satu yang dikabarkan.
  perform pg_advisory_xact_lock(hashtextextended('blood:' || new.challenge_id::text, 0));
  if (select scoreboard from public.settings) = 'hidden' or new.created_at > private.cutoff() then return null; end if;
  select name into v_name from private.accounts where id = new.account_id;
  if not found or exists (select 1 from public.solves o join private.accounts b on b.id = o.account_id
                           where o.challenge_id = new.challenge_id and o.id <> new.id) then return null; end if;
  select * into c from public.challenges where id = new.challenge_id;
  select site into v_site from private.webhook where id = 1;
  perform private.send_webhook_ping(null, jsonb_build_object(
    'author', jsonb_build_object('name', 'First blood'), 'title', c.title, 'url', v_site || '/challenges?id=' || c.id, 'color', 14753850,
    -- Nama tim bebas diisi peserta, jadi tanda format Discord dimatikan.
    'description', '**' || regexp_replace(v_name, '([][\\*_~`|()<>:#@-])', '\\\1', 'g') || '** jadi yang pertama menyelesaikan challenge ini.'
      || case when c.first_blood_bonus > 0 then ' Bonus +' || c.first_blood_bonus || ' poin.' else '' end,
    'fields', jsonb_build_array(jsonb_build_object('name', 'Kategori', 'value', c.category, 'inline', true))));
  return null;
exception when others then
  -- Kabar yang gagal tidak boleh menggagalkan solve.
  raise warning 'webhook: %', sqlerrm;
  return null;
end $$;
revoke all on function private.announce_first_blood() from public, anon, authenticated;
drop trigger if exists announce_first_blood on public.solves;
create trigger announce_first_blood after insert on public.solves
  for each row execute function private.announce_first_blood();

-- Dipasang ulang supaya daftar teman pasti membawa foto profil.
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
notify pgrst, 'reload schema';
