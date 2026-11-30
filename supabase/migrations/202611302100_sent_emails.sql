-- Emails Alimun sends to one person (owner, 30 Nov 2026: "make sure replies to messages and email are shown in the admin
-- panel so that i do not lose context over time"): replies to contact messages and personal emails, each kept with its
-- full text, linked to the contact message it answers and to the learner's account when there is one. Admin → Contact
-- messages shows them under each message, and a learner's file lists them with the campaign emails that learner got.
-- Written only by the server (api/ops.js ?action=email-send, service role); admins read. Idempotent; ends with a verify.
create table if not exists public.sent_emails (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  to_email text not null check (char_length(to_email) between 3 and 254),
  cc text check (cc is null or char_length(cc) <= 254),
  to_name text check (to_name is null or char_length(to_name) <= 200),
  user_id uuid references auth.users (id) on delete set null,
  contact_message_id uuid references public.contact_messages (id) on delete set null,
  kind text not null default 'reply' check (kind in ('reply', 'personal')),
  subject text not null check (char_length(subject) between 1 and 300),
  body text not null check (char_length(body) between 1 and 20000),
  lang text check (lang is null or lang ~ '^[a-z]{2}$'),
  sent_by uuid references auth.users (id) on delete set null,
  provider_id text check (provider_id is null or char_length(provider_id) <= 100),
  delivered boolean not null default true
);
alter table public.sent_emails enable row level security;
drop policy if exists sent_emails_admin_read on public.sent_emails;
create policy sent_emails_admin_read on public.sent_emails for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.sent_emails from anon, authenticated;
create index if not exists sent_emails_email_idx on public.sent_emails (lower(to_email), created_at desc);
create index if not exists sent_emails_user_idx on public.sent_emails (user_id, created_at desc);
create index if not exists sent_emails_message_idx on public.sent_emails (contact_message_id);

-- Verify
select
  (select relrowsecurity from pg_class where oid = 'public.sent_emails'::regclass) as rls_on,
  (select count(*) from pg_policies where tablename = 'sent_emails') as policies,
  has_table_privilege('anon', 'public.sent_emails', 'select') as anon_select_grant;
