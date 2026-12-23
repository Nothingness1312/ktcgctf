-- Kabar soal baru / diperbarui ke Discord lewat webhook. Aman dijalankan ulang.
-- URL webhook adalah rahasia: isi lewat Admin → Pengaturan, jangan ditulis di file ini.
create extension if not exists pg_net;

create table if not exists private.webhook (
  id int primary key default 1 check (id = 1),
  url text not null,
  site text not null
);
-- Soal yang sudah pernah tampil, supaya tidak dikabarkan sebagai "baru" dua kali.
create table if not exists private.announced (
  challenge_id uuid primary key references public.challenges (id) on delete cascade
);
alter table private.webhook enable row level security;
alter table private.announced enable row level security;
revoke all on private.webhook, private.announced from public, anon, authenticated;
insert into private.announced select id from public.challenges
 where state = 'visible' and (release_at is null or release_at <= now()) on conflict do nothing;

create or replace function private.send_webhook(p_embed jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare w private.webhook;
begin
  select * into w from private.webhook where id = 1;
  if not found then return null; end if;
  return net.http_post(url := w.url, body := jsonb_build_object(
    'embeds', jsonb_build_array(p_embed), 'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb)));
end $$;
revoke all on function private.send_webhook(jsonb) from public, anon, authenticated;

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
  perform private.send_webhook(jsonb_build_object(
    'author', jsonb_build_object('name', v_head), 'title', new.title, 'url', v_site || '/challenges?id=' || new.id,
    'color', case when v_was then 16756783 else 13238063 end,
    'description', case when v_was then 'Yang berubah: ' || array_to_string(v_changed, ', ') else '' end,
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
revoke all on function private.announce_challenge() from public, anon, authenticated;
drop trigger if exists announce_challenge on public.challenges;
create trigger announce_challenge after insert or update on public.challenges
  for each row execute function private.announce_challenge();

-- URL tidak pernah dikirim balik, bahkan ke admin.
create or replace function public.admin_webhook_active() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return exists (select 1 from private.webhook);
end $$;

create or replace function public.admin_set_webhook(p_url text, p_site text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text := btrim(coalesce(p_url, ''));
begin
  perform private.require_admin();
  if v_url = '' then delete from private.webhook where id = 1; return; end if;
  if v_url !~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then
    raise exception 'URL webhook Discord tidak valid.'; end if;
  if coalesce(p_site, '') !~ '^https?://[A-Za-z0-9.:-]+$' then raise exception 'Alamat situs tidak valid.'; end if;
  insert into private.webhook values (1, v_url, p_site) on conflict (id) do update set url = excluded.url, site = excluded.site;
end $$;

create or replace function public.admin_test_webhook() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform private.require_admin();
  v_id := private.send_webhook(jsonb_build_object('title', 'Webhook tersambung',
    'description', 'Challenge baru dan perubahan challenge akan dikabarkan di sini.', 'color', 13238063));
  if v_id is null then raise exception 'Webhook belum diisi.'; end if;
  return v_id;
end $$;

-- null = belum ada jawaban, 0 = gagal terhubung, selain itu kode HTTP dari Discord.
create or replace function public.admin_webhook_result(p_id bigint) returns int
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select coalesce(status_code, 0) from net._http_response where id = p_id);
end $$;

revoke all on function public.admin_webhook_active(), public.admin_set_webhook(text, text),
  public.admin_test_webhook(), public.admin_webhook_result(bigint) from public, anon, authenticated;
grant execute on function public.admin_webhook_active(), public.admin_set_webhook(text, text),
  public.admin_test_webhook(), public.admin_webhook_result(bigint) to authenticated;
notify pgrst, 'reload schema';
