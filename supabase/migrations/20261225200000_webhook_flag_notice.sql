-- Kabar soal baru di Discord kini mengingatkan bahwa flag di website target palsu; yang asli dari admin.
-- Jalankan setelah 20261225100000_discord_webhook.sql. Aman dijalankan ulang; webhook yang tersimpan tidak berubah.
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
