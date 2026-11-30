-- Black Friday last-day note (owner, 30 Nov 2026: "send all three"): the hourly launch email job sends it from
-- deal.last_at until the deal ends (23:59 Paris), to the same learners as the Black Friday message, once each
-- (campaign launch-en-2-bf-last; api/_lib/launch-email.js bfStep with last). Idempotent.
update public.app_settings
   set value = jsonb_set(value::jsonb, '{deal,last_at}', to_jsonb('2026-11-30T20:00:00Z'::text))::text
 where key = 'launch_offer' and value::jsonb -> 'deal' ->> 'name' = 'black-friday';
-- Verify
select value::jsonb -> 'deal' as deal from public.app_settings where key = 'launch_offer';
