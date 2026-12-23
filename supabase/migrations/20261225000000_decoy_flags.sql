-- Flag palsu per soal: siapa pun yang mengirimnya otomatis masuk Wall of Shame.
-- Jalankan setelah 20261224000000_anti_slop.sql. Aman dijalankan ulang; flag dan skor yang ada tidak berubah.

alter table public.flags drop constraint if exists flags_kind_check;
alter table public.flags add constraint flags_kind_check check (kind in ('exact', 'regex', 'decoy'));
alter table public.slop drop constraint if exists slop_kind_check;
alter table public.slop add constraint slop_kind_check check (kind in ('bait', 'bot', 'manual', 'decoy'));

create or replace function public.submit_flag(p_challenge uuid, p_flag text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_flag text := btrim(p_flag); c public.challenges; v_acc uuid; v_ok boolean; v_wrong int; v_limit int; v_admin boolean := private.is_admin(); v_decoy boolean;
begin
  if v_flag is null or v_flag = '' then raise exception 'Flag masih kosong.'; end if;
  if length(v_flag) > 500 then raise exception 'Flag terlalu panjang.'; end if;
  if not v_admin then v_acc := private.require_player(); end if;
  if not private.can_open(p_challenge) then raise exception 'Soal tidak tersedia.'; end if;
  select * into c from public.challenges where id = p_challenge;
  if not found then raise exception 'Soal tidak tersedia.'; end if;

  -- Jebakan: flag palsu yang hanya terbaca bila isi halaman disalin ke AI. Tidak dihitung sebagai percobaan.
  if not v_admin then
    if strpos(lower(v_flag), private.bait(auth.uid(), c.id)) > 0 then
      perform private.mark_slop(auth.uid(), 'bait'); return jsonb_build_object('status', 'slop'); end if;
  end if;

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
    select 1 from public.flags f where f.challenge_id = c.id and f.kind <> 'decoy' and case
      when f.kind = 'exact' and f.ignore_case then lower(f.value) = lower(v_flag)
      when f.kind = 'exact' then f.value = v_flag
      when f.ignore_case then v_flag ~* ('^(?:' || f.value || ')$')
      else v_flag ~ ('^(?:' || f.value || ')$') end) into v_ok;

  -- Flag palsu buatan admin. Flag asli selalu menang bila keduanya kebetulan cocok.
  v_decoy := not v_ok and exists (select 1 from public.flags f
    where f.challenge_id = c.id and f.kind = 'decoy' and lower(f.value) = lower(v_flag));

  -- Admin hanya mengetes; tidak pernah masuk skor.
  if v_admin then
    return jsonb_build_object('status', case when v_ok then 'admin_correct' when v_decoy then 'admin_decoy' else 'admin_incorrect' end);
  end if;

  insert into public.submissions (challenge_id, user_id, account_id, provided, correct)
  values (c.id, auth.uid(), v_acc, v_flag, v_ok);
  if v_ok then
    insert into public.solves (challenge_id, user_id, account_id) values (c.id, auth.uid(), v_acc);
    return jsonb_build_object('status', 'correct');
  end if;
  if v_decoy then
    perform private.mark_slop(auth.uid(), 'decoy');
    return jsonb_build_object('status', 'slop');
  end if;
  return jsonb_build_object('status', 'incorrect',
    'left', case when c.max_attempts > 0 then c.max_attempts - v_wrong - 1 end);
end $$;

create or replace function public.admin_stats() returns jsonb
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
             not exists (select 1 from public.flags f where f.challenge_id = c.id and f.kind <> 'decoy') no_flag
        from public.challenges c join private.challenge_values('infinity') v on v.challenge_id = c.id) q));
end $$;
