-- Owner, 5 Dec 2026: "put a time that is good for me and good for europe, so we can also invite people in american
-- continent ... like 11 am for me like we did with denys". The English A2 intensive (Mon–Fri, from 7 Dec, 12 weeks) moves
-- from 10:00 Dublin (03:00 for the teacher in Vancouver) to 19:00 Paris = 18:00 UTC until the end of the course
-- (26 Feb 2027, before Europe's clocks change) = 11:00 Vancouver (owner: UTC-7 all year), 13:00 New York, 18:00 Lisbon.
-- Paris is used, not America/Vancouver, because this database's zone data still has Vancouver at UTC-8 in winter.
-- The class dates are made again; the reservation points at the room, not at a date, so it stays.
-- Idempotent; refuses if a class date of this room was already attended.
do $$
declare v_room uuid := 'a8f30809-8d9a-4a66-9161-cf77798daed5';
begin
  if not exists (select 1 from public.cohorts where id = v_room) then return; end if;
  if exists (select 1 from public.cohorts where id = v_room and schedule_time = time '19:00' and timezone = 'Europe/Paris') then return; end if;
  if exists (select 1 from public.session_attendance a join public.sessions s on s.id = a.session_id where s.cohort_id = v_room) then
    raise exception 'a class date of the intensive was already attended; move it by hand';
  end if;
  delete from public.sessions where cohort_id = v_room and status = 'scheduled';
  update public.cohorts set schedule_time = time '19:00', timezone = 'Europe/Paris' where id = v_room;
  perform public.generate_room_sessions(v_room);
end $$;

-- Verify
select c.schedule_time, c.timezone, count(s.id) as sessions, min(s.scheduled_at) as first_class, max(s.scheduled_at) as last_class,
       count(*) filter (where extract(hour from s.scheduled_at at time zone 'UTC') <> 18) as not_18_utc
  from public.cohorts c left join public.sessions s on s.cohort_id = c.id
 where c.id = 'a8f30809-8d9a-4a66-9161-cf77798daed5' group by c.schedule_time, c.timezone;
