-- Emails people send to Alimun (owner, 1 Dec 2026: "yes set up incoming replies too"). support@alimun.com and
-- info@alimun.com stay in Google Workspace; a copy is forwarded to Resend's receiving address, Resend calls
-- api/webhooks/resend.js (email.received, signed), which fetches the message and keeps it here with the person's
-- account, the contact message and the last email Alimun sent them. Admin → Contact messages and the learner file show
-- them beside the emails Alimun sent (public.sent_emails). Written only by the server; admins read. Idempotent.
create table if not exists public.received_emails (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null unique check (char_length(provider_id) <= 100),
  received_at timestamptz not null default now(),
  from_email text not null check (char_length(from_email) between 3 and 254),
  from_name text check (from_name is null or char_length(from_name) <= 200),
  to_email text check (to_email is null or char_length(to_email) <= 500),
  subject text check (subject is null or char_length(subject) <= 500),
  body text not null default '' check (char_length(body) <= 50000),
  message_id text check (message_id is null or char_length(message_id) <= 500),
  in_reply_to text check (in_reply_to is null or char_length(in_reply_to) <= 500),
  attachments integer not null default 0,
  user_id uuid references auth.users (id) on delete set null,
  contact_message_id uuid references public.contact_messages (id) on delete set null,
  sent_email_id uuid references public.sent_emails (id) on delete set null
);
alter table public.received_emails enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'received_emails' and policyname = 'received_emails_admin_read') then
    create policy received_emails_admin_read on public.received_emails for select to authenticated using (public.is_admin());
  end if;
end $$;
revoke insert, update, delete on public.received_emails from anon, authenticated;
create index if not exists received_emails_from_idx on public.received_emails (lower(from_email), received_at desc);
create index if not exists received_emails_user_idx on public.received_emails (user_id, received_at desc);

-- Verify
select
  (select relrowsecurity from pg_class where oid = 'public.received_emails'::regclass) as rls_on,
  (select count(*) from pg_policies where tablename = 'received_emails') as policies,
  has_table_privilege('authenticated', 'public.received_emails', 'insert') as browser_insert;
