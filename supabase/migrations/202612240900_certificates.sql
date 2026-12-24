-- ============================================================
--  Certificates of completion (owner, 23 Dec 2026). A teacher of the learner or an admin issues one for a
--  course level; the learner sees it on Progress and opens it at /certificate/<code>, where anyone with the
--  code can check that it is real. Wording on the document (docs/LAUNCH_PRICING_SPEC.md): "certificate of
--  completion, level assessed by Alimun", never an official exam certificate.
--
--  public.certificates          one row per certificate. The learner's name, course and number of live classes
--                               attended are copied at the time of issue, so the document does not change later.
--                               Removed with the learner's account (on delete cascade).
--  issue_certificate(student, cohort, level)   teacher of the learner, or admin. Language comes from the class,
--                               or from the learner's profile when no class is given. One certificate per learner,
--                               language and level: asking again returns the one that exists.
--  revoke_certificate(id)       the person who issued it, or an admin. The row stays; the check page says withdrawn.
--  certificate_check(code)      open to everyone: what the check page shows for one code, nothing else.
--  Rows are written only by these functions (no insert, update or delete rule).
--  No existing data is changed. Idempotent. Ends with a verify query.
-- ============================================================

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  student_id uuid not null references public.student_profiles(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete set null,
  issued_by uuid references auth.users(id) on delete set null,
  learner_name text not null,
  language text not null,
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  classes_attended integer not null default 0,
  teacher_name text,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists certificates_student_idx on public.certificates (student_id);

alter table public.certificates enable row level security;
revoke all on public.certificates from anon;
revoke insert, update, delete on public.certificates from authenticated;
grant select on public.certificates to authenticated;

drop policy if exists certificates_select on public.certificates;
create policy certificates_select on public.certificates for select to authenticated
  using (public.is_admin()
      or student_id = public.my_student_profile_id()
      or issued_by = (select auth.uid())
      or public.teaches_student(student_id));

create or replace function public.issue_certificate(p_student uuid, p_cohort uuid, p_level text)
returns public.certificates language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_language text; v_teacher text; v_classes integer; v_row public.certificates;
begin
  -- Admin, a teacher of the learner now, or the teacher of the class given, where the learner has or had a place
  if auth.uid() is null or not (public.is_admin() or public.teaches_student(p_student)
      or (p_cohort is not null and public.teaches_cohort(p_cohort) and exists (
            select 1 from public.enrollments e where e.cohort_id = p_cohort and e.student_id = p_student and e.status in ('active', 'completed')))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_level is null or p_level not in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2') then
    raise exception 'unknown level' using errcode = '22023';
  end if;
  select nullif(btrim(sp.full_name), ''), sp.language into v_name, v_language
    from public.student_profiles sp where sp.id = p_student;
  if v_name is null then
    raise exception 'the learner has no name on their profile' using errcode = '22023';
  end if;
  if p_cohort is not null then
    if not public.is_admin() and not (public.teaches_cohort(p_cohort) and exists (
          select 1 from public.enrollments e where e.cohort_id = p_cohort and e.student_id = p_student and e.status in ('active', 'completed'))) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select c.language, tp.full_name into v_language, v_teacher
      from public.cohorts c left join public.teacher_profiles tp on tp.id = c.teacher_id
      where c.id = p_cohort;
  end if;
  if v_language is null or btrim(v_language) = '' then
    raise exception 'no course language' using errcode = '22023';
  end if;

  select * into v_row from public.certificates
    where student_id = p_student and language = v_language and level = p_level and revoked_at is null
    limit 1;
  if found then return v_row; end if;

  select count(distinct a.session_id) into v_classes
    from public.session_attendance a join public.sessions s on s.id = a.session_id
    where a.student_id = p_student and (p_cohort is null or s.cohort_id = p_cohort);

  insert into public.certificates (code, student_id, cohort_id, issued_by, learner_name, language, level, classes_attended, teacher_name)
  values ('ALM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' ||
                    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' ||
                    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)),
          p_student, p_cohort, auth.uid(), v_name, v_language, p_level, coalesce(v_classes, 0), nullif(btrim(v_teacher), ''))
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.revoke_certificate(p_id uuid)
returns public.certificates language plpgsql security definer set search_path = '' as $$
declare v_row public.certificates;
begin
  update public.certificates set revoked_at = now()
    where id = p_id and revoked_at is null and (public.is_admin() or issued_by = auth.uid())
    returning * into v_row;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  return v_row;
end;
$$;

create or replace function public.certificate_check(p_code text)
returns table (code text, learner_name text, language text, level text, classes_attended integer, teacher_name text, issued_at timestamptz, revoked boolean)
language sql stable security definer set search_path = '' as $$
  select c.code, c.learner_name, c.language, c.level, c.classes_attended, c.teacher_name, c.issued_at, c.revoked_at is not null
  from public.certificates c
  where c.code = upper(btrim(p_code)) and length(btrim(p_code)) between 10 and 24;
$$;

revoke all on function public.issue_certificate(uuid, uuid, text) from public, anon;
revoke all on function public.revoke_certificate(uuid) from public, anon;
grant execute on function public.issue_certificate(uuid, uuid, text) to authenticated;
grant execute on function public.revoke_certificate(uuid) to authenticated;
revoke all on function public.certificate_check(text) from public;
grant execute on function public.certificate_check(text) to anon, authenticated;

-- Verify
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'certificates') as table_made,
       (select relrowsecurity from pg_class where oid = 'public.certificates'::regclass) as row_security,
       (select count(*) from pg_policies where tablename = 'certificates') as rules,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname in ('issue_certificate', 'revoke_certificate', 'certificate_check')) as functions;
