-- Clearer sign-up alerts for the owner's hub (Telegram) (owner, 13 Dec 2026).
--
-- Before: every new account (learners before confirming their email, teachers, invites) sent "New signup" with the
-- email only, so the alerts did not match Admin → Students (which lists learner profiles).
-- Now, through the same hub (vault secrets hub_url and hub_secret_alimun, type 'signup'):
--   * a new account says what it is: "New teacher application", "New account, email not confirmed yet" or
--     "New account", with the full email, the language learnt or taught (and level), the country and the dashboard
--     language;
--   * a new learner profile (the sign-up finished: email confirmed and welcome questions answered, the moment the learner
--     appears in Admin → Students) says "New learner", with the same details and the goal.
-- public.notify_hub() is left as it is: the newsletter trigger (email_signups) still uses it.
-- Idempotent.

-- One event to the hub. Never blocks the insert that triggered it.
create or replace function public.hub_post(p_type text, p_title text, p_detail text)
returns void language plpgsql security definer set search_path = '' as $$
declare hub_url text; hub_secret text;
begin
  select decrypted_secret into hub_url from vault.decrypted_secrets where name = 'hub_url';
  select decrypted_secret into hub_secret from vault.decrypted_secrets where name = 'hub_secret_alimun';
  if hub_url is null or hub_secret is null then return; end if;
  perform net.http_post(
    url := hub_url || '/api/event',
    headers := jsonb_build_object('authorization', 'Bearer ' || hub_secret, 'content-type', 'application/json'),
    body := jsonb_build_object('type', p_type, 'title', left(p_title, 300), 'detail', left(p_detail, 1500)),
    timeout_milliseconds := 3000
  );
exception when others then
  raise warning 'hub_post failed: %', sqlerrm;
end;
$$;

-- "Spain (ES)" from a country code; the code alone when the name is unknown; null without a code.
create or replace function public.hub_country(p_code text)
returns text language sql stable security definer set search_path = '' as $$
  select case when nullif(trim(p_code), '') is null then null
    else coalesce((select b.name || ' (' || b.country || ')' from public.country_bands b where b.country = upper(trim(p_code))), upper(trim(p_code))) end;
$$;

-- The full email address with a full-width ＠ (U+FF20): the hub hides addresses written with a plain @ as ****,
-- The owner picked this over "name (at) gmail.com" and a zero-width space around @ (13 Dec 2026).
-- (owner, 13 Dec 2026: "show the whole address not with ****").
create or replace function public.hub_email(p_email text)
returns text language sql immutable set search_path = '' as $$
  select coalesce(replace(p_email, '@', U&'\FF20'), '?');
$$;

-- The dashboard languages (js/translations.js)
create or replace function public.hub_ui_lang(p_code text)
returns text language sql immutable set search_path = '' as $$
  select case lower(coalesce(p_code, ''))
    when 'en' then 'English' when 'fr' then 'French' when 'es' then 'Spanish' when 'de' then 'German'
    when 'it' then 'Italian' when 'pt' then 'Portuguese' when 'zh' then 'Chinese' when 'ar' then 'Arabic'
    when 'ma' then 'French (Morocco)' when '' then null else p_code end;
$$;

-- New account (auth.users AFTER INSERT; the role is already in app_metadata, set by trg_set_app_role BEFORE INSERT)
create or replace function public.notify_hub_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  role text := coalesce(new.raw_app_meta_data->>'role', m->>'role', 'student');
  p jsonb := m->'onboarding'->'placement';
  learning text; title text; lines text[] := '{}';
begin
  if role = 'teacher' then
    title := 'New teacher application: ' || public.hub_email(new.email);
    learning := nullif(m->'teacher_application'->>'language', '');
    if learning is not null then lines := lines || ('Teaches: ' || learning); end if;
  elsif role = 'admin' then
    title := 'New admin account: ' || public.hub_email(new.email);
  else
    title := case when new.email_confirmed_at is null then 'New account, email not confirmed yet: ' else 'New account: ' end || public.hub_email(new.email);
    learning := nullif(p->>'language', '');
    if learning is not null then
      lines := lines || ('Learning: ' || learning || coalesce(' ' || nullif(p->>'level', ''), '')
        || case when (p->>'self_reported')::boolean is true then ' (chosen, no test)' when p->>'level' is not null then ' (level test)' else '' end);
    end if;
  end if;
  if nullif(m->>'full_name', '') is not null then lines := lines || ('Name: ' || left(m->>'full_name', 100)); end if;
  lines := lines || ('Country: ' || coalesce(public.hub_country(m->>'country'), 'unknown'));
  lines := lines || ('Dashboard language: ' || coalesce(public.hub_ui_lang(m->>'ui_lang'), 'unknown'));
  lines := lines || ('Email: ' || public.hub_email(new.email));
  -- The title carries the language and country too, as the Telegram message shows only the title.
  title := title || coalesce(' | ' || case when role = 'teacher' then 'Teaches ' else 'Learning ' end
      || learning || case when role = 'teacher' then '' else coalesce(' ' || nullif(p->>'level', ''), '') end, '')
    || ' | ' || coalesce(public.hub_country(m->>'country'), 'country unknown');
  perform public.hub_post('signup', title, array_to_string(lines, E'\n'));
  return new;
exception when others then
  raise warning 'notify_hub_account failed: %', sqlerrm;
  return new;
end;
$$;

-- New learner profile: the sign-up is finished and the learner is in Admin → Students
create or replace function public.notify_hub_learner()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  u record; m jsonb; lines text[] := '{}';
begin
  select email, raw_user_meta_data into u from auth.users where id = new.user_id;
  m := coalesce(u.raw_user_meta_data, '{}'::jsonb);
  lines := lines || ('Learning: ' || coalesce(new.language, '?') || coalesce(' ' || new.level, '')
    || case when new.placement is not null then ' (level test)' else '' end);
  if new.goal_track is not null then lines := lines || ('Goal: ' || new.goal_track || coalesce(', ' || new.goal_timeframe, '')); end if;
  if nullif(new.full_name, '') is not null then lines := lines || ('Name: ' || left(new.full_name, 100)); end if;
  lines := lines || ('Country: ' || coalesce(public.hub_country(coalesce(new.country, m->>'country')), 'unknown'));
  lines := lines || ('Dashboard language: ' || coalesce(public.hub_ui_lang(coalesce(new.ui_lang, m->>'ui_lang')), 'unknown'));
  lines := lines || ('Email: ' || public.hub_email(u.email));
  perform public.hub_post('signup', 'New learner: ' || public.hub_email(u.email)
    || ' | Learning ' || coalesce(new.language, '?') || coalesce(' ' || new.level, '')
    || ' | ' || coalesce(public.hub_country(coalesce(new.country, m->>'country')), 'country unknown'),
    array_to_string(lines, E'\n'));
  return null;
exception when others then
  raise warning 'notify_hub_learner failed: %', sqlerrm;
  return null;
end;
$$;

revoke all on function public.hub_post(text, text, text) from public, anon, authenticated;
revoke all on function public.hub_country(text) from public, anon, authenticated;
revoke all on function public.notify_hub_account() from public, anon, authenticated;
revoke all on function public.notify_hub_learner() from public, anon, authenticated;

drop trigger if exists trg_notify_hub_signup on auth.users;
create trigger trg_notify_hub_signup after insert on auth.users
  for each row execute function public.notify_hub_account();

drop trigger if exists trg_notify_hub_learner on public.student_profiles;
create trigger trg_notify_hub_learner after insert on public.student_profiles
  for each row execute function public.notify_hub_learner();

-- Verify: both triggers point at the new functions; the newsletter trigger still uses notify_hub.
select tgname, tgrelid::regclass as tbl, tgfoid::regproc as fn from pg_trigger
where tgname in ('trg_notify_hub_signup', 'trg_notify_hub_learner', 'trg_notify_hub_email_signup');
select public.hub_country('es') as country_name, public.hub_ui_lang('pt') as ui_lang_name;
