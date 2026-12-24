-- Riwayat perubahan foto profil, supaya foto yang hilang bisa dilacak dan dikembalikan.
-- Hanya terbaca lewat SQL Editor. Aman dijalankan ulang; tidak mengubah profil siapa pun.
--   select p.username, h.* from private.avatar_history h join public.profiles p on p.id = h.user_id order by h.at desc;
create table if not exists private.avatar_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  old_url text not null,
  new_url text not null,
  changed_by uuid, -- null = lewat dashboard Supabase / SQL Editor
  at timestamptz not null default now()
);
create index if not exists avatar_history_user_idx on private.avatar_history (user_id, id desc);
alter table private.avatar_history enable row level security;
revoke all on private.avatar_history from public, anon, authenticated;

create or replace function private.log_avatar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.avatar_history (user_id, old_url, new_url, changed_by) values (new.id, old.avatar_url, new.avatar_url, auth.uid());
  -- Cukup 10 perubahan terakhir per orang.
  delete from private.avatar_history where user_id = new.id and id not in (
    select id from private.avatar_history where user_id = new.id order by id desc limit 10);
  return null;
end $$;
revoke all on function private.log_avatar() from public, anon, authenticated;
drop trigger if exists log_avatar on public.profiles;
create trigger log_avatar after update of avatar_url on public.profiles
  for each row when (old.avatar_url is distinct from new.avatar_url) execute function private.log_avatar();
