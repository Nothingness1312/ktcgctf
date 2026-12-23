-- Aktivitas terbaru di dashboard. Jalankan setelah 20261223200000_security.sql. Aman dijalankan ulang; tidak mengubah data.

-- Solve terbaru semua peserta, mengikuti freeze dan pengaturan scoreboard.
create or replace function public.recent_solves() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_scoreboard();
  return (select coalesce(jsonb_agg(q order by q.at desc), '[]') from (
    select a.id, a.name, a.avatar, c.title, c.category, s.created_at at,
           not exists (select 1 from public.solves o join private.accounts b on b.id = o.account_id
                        where o.challenge_id = s.challenge_id and (o.created_at, o.id) < (s.created_at, s.id)) blood
      from public.solves s join private.accounts a on a.id = s.account_id join public.challenges c on c.id = s.challenge_id
     where s.created_at <= private.cutoff() and c.state = 'visible' and (c.release_at is null or c.release_at <= now())
     order by s.created_at desc, s.id desc limit 8) q);
end $$;

revoke all on function public.recent_solves() from public, anon, authenticated;
grant execute on function public.recent_solves() to authenticated;
notify pgrst, 'reload schema';
