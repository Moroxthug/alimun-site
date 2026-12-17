-- Growth: where learners come from, from the first visit to paying (owner, 17 Dec 2026: "lead funnels must be clear,
-- we need to know who brings who ... metrics for the future where we will need to get influencers or 3rd party
-- marketing agencies"; "just the fact we were mentioned somewhere is enough").
--
-- 1. site_visits: visits to alimun.com counted per day, channel, source, campaign, landing page, country and device.
--    Counts only: no IP address, no identifier, nothing stored in the visitor's browser (js/visit.js sends one beacon
--    when someone arrives from outside the site; api/ops.js?action=visit adds 1 through record_visit()).
-- 2. visit_sources: every outside site or campaign that ever sent a visitor, with the day it was first seen. The first
--    visit from a new one sends an alert to the ops hub (Telegram), at most 20 a day: "we were mentioned somewhere".
-- 3. acq_channel() / signup_channel(): one place that turns a link tag, a referring site or the sign-up answer into a
--    channel, used for visits and sign-ups alike.
-- 4. admin_growth(days): for learners who signed up in the period, by channel: sign-ups, confirmed, profile, used the
--    dashboard, booked a class or place, attended a live class, paid, paying now, revenue in EUR; visits by channel,
--    by day and by landing page; the sites that sent visitors; teacher applications by channel; the people.
-- Idempotent. Ends with a verify query.

create table if not exists public.site_visits (
  day date not null,
  channel text not null,
  source text not null default '',
  campaign text not null default '',
  landing text not null default '',
  country text not null default '',
  device text not null default '',
  visits integer not null default 0,
  primary key (day, channel, source, campaign, landing, country, device)
);
alter table public.site_visits enable row level security;
revoke all on public.site_visits from public, anon, authenticated;

create table if not exists public.visit_sources (
  source text primary key,
  channel text not null,
  first_seen timestamptz not null default now(),
  first_landing text not null default '',
  alerted boolean not null default false
);
alter table public.visit_sources enable row level security;
revoke all on public.visit_sources from public, anon, authenticated;

-- A link tag or referring site to a channel; p_heard (the sign-up answer) only when neither says anything.
create or replace function public.acq_channel(p_utm text, p_ref text, p_heard text)
returns text language sql immutable set search_path = '' as $$
  with x as (select lower(coalesce(nullif(trim(p_utm), ''), '')) as u, lower(regexp_replace(coalesce(trim(p_ref), ''), '^www\.', '')) as r)
  select case
    when u ~ '(^|\.)(chatgpt|openai)' or r ~ '(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$' then 'chatgpt'
    when u ~ 'perplexity' or r ~ '(^|\.)perplexity\.ai$' then 'perplexity'
    when u ~ 'gemini' or r = 'gemini.google.com' then 'gemini'
    when u ~ 'copilot' or r ~ '(^|\.)copilot\.microsoft\.com$' then 'copilot'
    when u ~ '(^|\.)claude' or r ~ '(^|\.)claude\.ai$' then 'claude'
    when u ~ '^(google|adwords|gads)' or r ~ '(^|\.)google\.[a-z.]+$' then 'google'
    when u ~ '^(bing|duckduckgo|yahoo|ecosia|yandex|brave|qwant)' or r ~ '(^|\.)(bing\.com|duckduckgo\.com|yahoo\.[a-z.]+|ecosia\.org|yandex\.[a-z.]+|search\.brave\.com|qwant\.com|baidu\.com|naver\.com)$' then 'other_search'
    when u ~ '^(facebook|fb|meta)' or r ~ '(^|\.)(facebook\.com|fb\.com|fb\.me)$' then 'facebook'
    when u ~ '^(instagram|ig)' or r ~ '(^|\.)instagram\.com$' then 'instagram'
    when u ~ '^tiktok' or r ~ '(^|\.)tiktok\.com$' then 'tiktok'
    when u ~ '^(youtube|yt)' or r ~ '(^|\.)(youtube\.com|youtu\.be)$' then 'youtube'
    when u ~ '^(twitter|x)$' or r ~ '(^|\.)(t\.co|x\.com|twitter\.com)$' then 'x'
    when u ~ '^linkedin' or r ~ '(^|\.)(linkedin\.com|lnkd\.in)$' then 'linkedin'
    when u ~ '^reddit' or r ~ '(^|\.)reddit\.com$' then 'reddit'
    when u ~ '^(whatsapp|wa)$' or r ~ '(^|\.)(whatsapp\.com|wa\.me)$' then 'whatsapp'
    when u ~ '^(telegram|tg)$' or r ~ '(^|\.)(t\.me|telegram\.org|telegram\.me)$' then 'telegram'
    when u ~ '^linktree' or r ~ '(^|\.)(linktr\.ee|linktree\.com)$' then 'linktree'
    when u ~ '^(email|newsletter|mail|resend)' or r ~ '(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)$' then 'email'
    when u <> '' then 'campaign'
    when r <> '' then 'site'
    when p_heard = 'chatgpt' then 'chatgpt'
    when p_heard = 'search' then 'search'
    when p_heard in ('instagram', 'tiktok', 'youtube', 'facebook') then p_heard
    when p_heard = 'friend' then 'word_of_mouth'
    when p_heard = 'school' then 'school'
    when p_heard = 'other' then 'other'
    else 'direct' end
  from x;
$$;

-- A sign-up's channel: what the first visit says when it names a site or a tag, otherwise their answer, otherwise
-- 'direct' (first visit recorded, no site) or 'unknown' (nothing recorded and no answer).
create or replace function public.signup_channel(p_utm text, p_ref text, p_landing text, p_heard text)
returns text language sql immutable set search_path = '' as $$
  select case
    when nullif(trim(coalesce(p_utm, '')), '') is not null or nullif(trim(coalesce(p_ref, '')), '') is not null then public.acq_channel(p_utm, p_ref, null)
    when nullif(p_heard, '') is not null then public.acq_channel(null, null, p_heard)
    when p_landing is not null then 'direct'
    else 'unknown' end;
$$;

-- One visit (api/ops.js?action=visit, service role only). Inputs are cleaned by the API and again here.
create or replace function public.record_visit(p_ref text, p_utm_source text, p_utm_medium text, p_utm_campaign text,
  p_landing text, p_country text, p_device text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ref text := left(lower(regexp_replace(coalesce(trim(p_ref), ''), '^www\.', '')), 100);
  v_utm text := left(lower(coalesce(trim(p_utm_source), '')), 100);
  v_channel text;
  v_source text;
  v_landing text := left(coalesce(nullif(regexp_replace(coalesce(p_landing, ''), '[^A-Za-z0-9/_.-]', '', 'g'), ''), '/'), 120);
  v_country text := upper(left(regexp_replace(coalesce(p_country, ''), '[^A-Za-z]', '', 'g'), 2));
  v_device text := case when p_device in ('phone', 'tablet', 'desktop') then p_device else '' end;
  v_new boolean := false;
begin
  v_channel := public.acq_channel(v_utm, v_ref, null);
  v_source := case when v_utm <> '' then v_utm || coalesce(nullif(' / ' || left(lower(trim(coalesce(p_utm_medium, ''))), 60), ' / '), '') else v_ref end;
  insert into public.site_visits as s (day, channel, source, campaign, landing, country, device, visits)
  values ((now() at time zone 'utc')::date, v_channel, v_source, left(lower(coalesce(trim(p_utm_campaign), '')), 100), v_landing, v_country, v_device, 1)
  on conflict (day, channel, source, campaign, landing, country, device) do update set visits = s.visits + 1;
  if v_source <> '' then
    insert into public.visit_sources (source, channel, first_landing) values (v_source, v_channel, v_landing)
    on conflict (source) do nothing returning true into v_new;
    if coalesce(v_new, false) and (select count(*) from public.visit_sources where alerted and first_seen > now() - interval '1 day') < 20 then
      update public.visit_sources set alerted = true where source = v_source;
      perform public.hub_post('signup', 'New place sending visitors: ' || v_source,
        'First visit from it, to ' || v_landing || coalesce(E'\nCountry: ' || public.hub_country(nullif(v_country, '')), '')
        || E'\nSomething there links to alimun.com: a post, a page, a message or an AI answer.');
    end if;
  end if;
end $$;
revoke all on function public.record_visit(text, text, text, text, text, text, text) from public, anon, authenticated;

-- The growth page (Admin, Growth)
create or replace function public.admin_growth(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare r jsonb; since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 3650));
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  with rates as (
    select distinct on (currency) currency, per_eur from public.fx_rates where per_eur > 0 order by currency, day desc
  ),
  people as (
    select u.id as user_id, u.created_at, u.email, u.email_confirmed_at is not null as confirmed, sp.id as sid,
      coalesce(sp.full_name, u.raw_user_meta_data ->> 'full_name') as name, sp.language, sp.level,
      public.signup_channel(ss.utm_source, ss.referrer_host, ss.landing_path, ss.heard_from) as channel,
      coalesce(nullif(ss.utm_source, ''), ss.referrer_host) as site, ss.heard_from, ss.landing_path, ss.utm_campaign
    from auth.users u
    left join public.student_profiles sp on sp.user_id = u.id
    left join public.signup_sources ss on ss.user_id = u.id
    where u.created_at >= since
      and coalesce(u.raw_app_meta_data ->> 'role', u.raw_user_meta_data ->> 'role', 'student') not in ('teacher', 'admin')
      and not exists (select 1 from public.teacher_profiles t where t.user_id = u.id)
      and not public.is_test_user(u.id)
  ),
  steps as (
    select p.*,
      p.sid is not null as profile,
      exists (select 1 from public.activity_events a where a.user_id = p.user_id) as active,
      (exists (select 1 from public.entitlements e where e.user_id = p.user_id)
        or exists (select 1 from public.enrollments en where en.student_id = p.sid)) as booked,
      exists (select 1 from public.session_attendance sa where sa.student_id = p.sid) as attended,
      (exists (select 1 from public.entitlements e where e.user_id = p.user_id and e.amount_paid > 0)
        or exists (select 1 from public.tutor_credit_lots l where l.student_id = p.sid and l.stripe_session_id is not null)) as paid,
      exists (select 1 from public.entitlements e where e.user_id = p.user_id and e.amount_paid > 0 and e.status = 'active') as paying_now,
      coalesce((select round(sum(e.amount_paid / 100.0 / case when lower(e.currency) = 'eur' then 1 else coalesce((select per_eur from rates where rates.currency = lower(e.currency)), null) end), 2)
        from public.entitlements e where e.user_id = p.user_id and e.amount_paid > 0), 0) as revenue_eur
    from people p
  ),
  by_people as (
    select channel, count(*) as signups, count(*) filter (where confirmed) as confirmed, count(*) filter (where profile) as profile,
      count(*) filter (where active) as active, count(*) filter (where booked) as booked, count(*) filter (where attended) as attended,
      count(*) filter (where paid) as paid, count(*) filter (where paying_now) as paying_now, coalesce(sum(revenue_eur), 0) as revenue_eur
    from steps group by channel
  ),
  visits as (select * from public.site_visits where day >= (since at time zone 'utc')::date),
  by_visits as (select channel, sum(visits) as visits from visits group by channel),
  channels as (
    select coalesce(p.channel, v.channel) as channel, coalesce(v.visits, 0) as visits, coalesce(p.signups, 0) as signups,
      coalesce(p.confirmed, 0) as confirmed, coalesce(p.profile, 0) as profile, coalesce(p.active, 0) as active,
      coalesce(p.booked, 0) as booked, coalesce(p.attended, 0) as attended, coalesce(p.paid, 0) as paid,
      coalesce(p.paying_now, 0) as paying_now, coalesce(p.revenue_eur, 0) as revenue_eur
    from by_people p full join by_visits v on v.channel = p.channel
  ),
  teachers as (
    select public.signup_channel(ss.utm_source, ss.referrer_host, ss.landing_path, ss.heard_from) as channel, count(*) as n
    from public.teacher_profiles t join auth.users u on u.id = t.user_id
    left join public.signup_sources ss on ss.user_id = u.id
    where u.created_at >= since and not public.is_test_user(u.id) group by 1
  )
  select jsonb_build_object(
    'since', since,
    'counting_since', (select min(day) from public.site_visits),
    'channels', (select coalesce(jsonb_agg(to_jsonb(c) order by c.signups desc, c.visits desc), '[]'::jsonb) from channels c),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'visits', d.n) order by d.day), '[]'::jsonb)
      from (select day, sum(visits) as n from visits group by day) d),
    'landings', (select coalesce(jsonb_agg(jsonb_build_object('landing', l.landing, 'visits', l.n) order by l.n desc), '[]'::jsonb)
      from (select landing, sum(visits) as n from visits group by landing order by 2 desc limit 15) l),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('country', k.country, 'visits', k.n) order by k.n desc), '[]'::jsonb)
      from (select country, sum(visits) as n from visits where country <> '' group by country order by 2 desc limit 15) k),
    'devices', (select coalesce(jsonb_object_agg(z.device, z.n), '{}'::jsonb) from (select coalesce(nullif(device, ''), 'unknown') as device, sum(visits) as n from visits group by 1) z),
    'sites', (select coalesce(jsonb_agg(jsonb_build_object('source', s.source, 'channel', s.channel, 'first_seen', s.first_seen, 'first_landing', s.first_landing,
        'visits', coalesce((select sum(v.visits) from visits v where v.source = s.source), 0)) order by s.first_seen desc), '[]'::jsonb)
      from (select * from public.visit_sources order by first_seen desc limit 60) s),
    'teachers', (select coalesce(jsonb_agg(jsonb_build_object('channel', t.channel, 'applications', t.n) order by t.n desc), '[]'::jsonb) from teachers t),
    'people', (select coalesce(jsonb_agg(x order by x ->> 'created_at' desc), '[]'::jsonb) from (
      select jsonb_build_object('user_id', s.user_id, 'student_id', s.sid, 'name', s.name, 'email', s.email, 'created_at', s.created_at,
        'channel', s.channel, 'site', s.site, 'heard_from', s.heard_from, 'landing_path', s.landing_path, 'campaign', s.utm_campaign,
        'language', s.language, 'level', s.level,
        'stage', case when s.paying_now then 'paying' when s.paid then 'paid' when s.attended then 'attended' when s.booked then 'booked'
          when s.active then 'active' when s.profile then 'profile' when s.confirmed then 'confirmed' else 'signed_up' end,
        'revenue_eur', s.revenue_eur) as x
      from steps s order by s.created_at desc limit 400) y)
  ) into r;
  return r;
end $function$;
revoke execute on function public.admin_growth(integer) from public, anon;
grant execute on function public.admin_growth(integer) to authenticated;

-- Sources already known from sign-ups count as seen, so they do not alert on the first day
insert into public.visit_sources (source, channel, first_seen, first_landing, alerted)
select src, public.acq_channel(case when s_utm then src end, case when s_utm then null else src end, null), min_at, coalesce(lp, '/'), true from (
  select lower(coalesce(nullif(utm_source, ''), regexp_replace(referrer_host, '^www\.', ''))) src, bool_or(nullif(utm_source, '') is not null) s_utm, min(created_at) min_at, min(landing_path) lp
  from public.signup_sources where coalesce(nullif(utm_source, ''), referrer_host) is not null group by 1) z
on conflict (source) do nothing;

-- Verify
select
  (select relrowsecurity from pg_class where oid = 'public.site_visits'::regclass) as visits_rls,
  (select relrowsecurity from pg_class where oid = 'public.visit_sources'::regclass) as sources_rls,
  public.acq_channel('chatgpt.com', null, null) as t_chatgpt,
  public.acq_channel(null, 'lm.facebook.com', null) as t_facebook,
  public.acq_channel(null, 'www.google.es', null) as t_google,
  public.signup_channel(null, null, '/', 'friend') as t_friend,
  public.signup_channel(null, null, null, null) as t_unknown,
  has_function_privilege('anon', 'public.record_visit(text, text, text, text, text, text, text)', 'execute') as anon_can_record,
  has_function_privilege('anon', 'public.admin_growth(integer)', 'execute') as anon_can_read;
