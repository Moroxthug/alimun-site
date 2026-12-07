-- Owner, 7 Dec 2026: "tell him that the class is not made yet, so we will move beginning of class to next week". The
-- English A2 intensive (one reservation, needs more learners) starts on Monday 14 December instead of 7 December, same
-- time (Mon–Fri 19:00 Paris = 18:00 UTC = 11:00 Vancouver), 12 weeks to 5 March 2027 (before Europe's clock change on
-- 28 March, so still 18:00 UTC). Decided on 14 December 04:00 UTC. The reservation points at the room and stays.
-- Applied before the 7 December 04:00 UTC room job. Idempotent; refuses if a class date was attended or the room decided.
do $$
declare v_room uuid := 'a8f30809-8d9a-4a66-9161-cf77798daed5';
begin
  if not exists (select 1 from public.cohorts where id = v_room) then return; end if;
  if exists (select 1 from public.cohorts where id = v_room and starts_on = date '2026-12-14') then return; end if;
  if exists (select 1 from public.session_attendance a join public.sessions s on s.id = a.session_id where s.cohort_id = v_room) then
    raise exception 'a class date of the intensive was already attended; move it by hand';
  end if;
  if exists (select 1 from public.cohorts where id = v_room and room_state <> 'published') then
    raise exception 'the intensive has already been decided; move it by hand';
  end if;
  delete from public.sessions where cohort_id = v_room and status = 'scheduled';
  update public.cohorts set starts_on = date '2026-12-14', decide_at = timestamptz '2026-12-14 04:00:00+00' where id = v_room;
  perform public.generate_room_sessions(v_room);
end $$;

-- Verify
select c.starts_on, c.decide_at, c.room_state, count(s.id) as sessions, min(s.scheduled_at) as first_class, max(s.scheduled_at) as last_class,
       count(*) filter (where extract(hour from s.scheduled_at at time zone 'UTC') <> 18) as not_18_utc
  from public.cohorts c left join public.sessions s on s.cohort_id = c.id
 where c.id = 'a8f30809-8d9a-4a66-9161-cf77798daed5' group by c.starts_on, c.decide_at, c.room_state;
