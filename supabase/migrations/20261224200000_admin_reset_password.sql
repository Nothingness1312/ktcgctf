-- Admin me-reset password peserta tanpa tahu password lamanya. Aman dijalankan ulang; tidak mengubah data saat dijalankan.
-- Password sementara dibuat acak, hanya ditampilkan sekali, dan semua sesi lama peserta dimatikan.
create or replace function public.admin_reset_password(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_pass text := translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', 'xy');
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'Ganti passwordmu sendiri lewat halaman Akun.'; end if;
  -- Tanpa batas ini, satu admin bisa mengambil alih akun admin lain.
  if not exists (select 1 from public.profiles where id = p_user and role = 'player') then
    raise exception 'Hanya password peserta yang bisa di-reset.'; end if;
  update auth.users set encrypted_password = extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
         recovery_token = '', updated_at = now() where id = p_user;
  if not found then raise exception 'Akun tidak ditemukan.'; end if;
  delete from auth.sessions where user_id = p_user;
  return v_pass;
end $$;
revoke all on function public.admin_reset_password(uuid) from public, anon, authenticated;
grant execute on function public.admin_reset_password(uuid) to authenticated;
notify pgrst, 'reload schema';
