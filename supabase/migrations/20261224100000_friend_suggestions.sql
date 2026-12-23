-- Saran teman. Jalankan setelah 20261223100000_social.sql. Aman dijalankan ulang; tidak mengubah data.
-- Urutan: teman yang sama terbanyak, lalu yang paling baru bergabung. Orang yang sudah berteman atau sedang diminta tidak ikut.
create or replace function public.friend_suggestions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.require_user();
begin
  return (
    with mine as (
      select case when requester = v_me then addressee else requester end id
        from public.friendships where accepted and v_me in (requester, addressee)),
    mutual as (
      select x.id, count(*) n from (
        select case when f.requester = m.id then f.addressee else f.requester end id
          from mine m join public.friendships f on f.accepted and m.id in (f.requester, f.addressee)) x group by x.id)
    select coalesce(jsonb_agg(q order by q.mutual desc, q.created_at desc), '[]') from (
      select p.id, p.username, p.avatar_url avatar, 'none' status, coalesce(u.n, 0) mutual, p.created_at
        from public.profiles p left join mutual u on u.id = p.id
       where p.id <> v_me and p.role = 'player' and not p.banned and not p.hidden
         and not exists (select 1 from public.friendships f where (f.requester, f.addressee) in ((v_me, p.id), (p.id, v_me)))
       order by coalesce(u.n, 0) desc, p.created_at desc limit 6) q);
end $$;
revoke all on function public.friend_suggestions() from public, anon, authenticated;
grant execute on function public.friend_suggestions() to authenticated;
notify pgrst, 'reload schema';
