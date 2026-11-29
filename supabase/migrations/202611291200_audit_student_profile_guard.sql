-- Security audit Nov 2026, finding P2-01 (docs/audit/2026-11/FINDINGS.md).
-- 202611071000_admin_given_plan.sql made the student profile guard clear plan_given_until when a profile is
-- created from the browser. 202611072000_ui_lang.sql redefined the guard to add ui_lang and dropped that line,
-- so since 7 Nov 2026 any signed-in account without a student profile could create one with
-- plan_given_until = '2099-01-01' and get the paid plan (tutor minutes, materials, waitlist places, classes)
-- without paying. This restores the line. Same function otherwise, byte for byte the production version.
-- Idempotent; ends with a verify query.

create or replace function public.guard_student_profile_columns()
returns trigger language plpgsql set search_path = '' as $$
declare
  client_cols constant text[] := array[
    'full_name', 'language', 'level', 'goal_track', 'timezone',
    'preferred_time_start', 'preferred_time_end', 'preferred_days',
    'waitlist_opt_in', 'goal_timeframe', 'placement', 'country', 'ui_lang', 'updated_at'];
begin
  if new.timezone is not null
     and (tg_op = 'INSERT' or new.timezone is distinct from old.timezone)
     and not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new.timezone) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  if not public.is_client_write() then return new; end if;
  if tg_op = 'INSERT' then
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
    new.stripe_subscription_status := null;
    new.enrolled_cohort_id := null;
    new.plan_given_until := null;
    if new.tier is distinct from 'waitlist' then
      new.tier := 'free';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - client_cols) is distinct from (to_jsonb(old) - client_cols) then
    raise exception 'only name, language, level, goal, country and schedule preferences can be changed from the dashboard'
      using errcode = '42501';
  end if;
  return new;
end $$;

-- Verify: the guard clears plan_given_until on insert and is still attached
select position('new.plan_given_until := null' in pg_get_functiondef('public.guard_student_profile_columns'::regproc)) > 0 as insert_clears_plan,
       exists (select 1 from pg_trigger where tgname = 'trg_guard_student_profile_columns' and tgrelid = 'public.student_profiles'::regclass) as trigger_ok;
