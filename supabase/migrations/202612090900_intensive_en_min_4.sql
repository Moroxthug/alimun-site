-- Owner, 9 Dec 2026: the English intensive starting 14 Dec 2026 needs at least 4 learners to start (was 1).
-- Below 4 at decide_at (14 Dec 04:00 UTC) the room is cancelled and nobody is charged. Already applied to production.
update public.cohorts set min_learners = 4
 where id = 'a8f30809-8d9a-4a66-9161-cf77798daed5' and min_learners is distinct from 4;

select id, product_key, room_state, starts_on, min_learners, decide_at from public.cohorts
 where id = 'a8f30809-8d9a-4a66-9161-cf77798daed5';
