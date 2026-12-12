-- Stage 1 TG4: the college pack tables (6.2), their RLS (6.7 with Stage 1 clarification d), the
-- calendar index (6.8), the profile links to the pack (Stage 0 clarification b) and the two
-- onboarding RPCs (4.6). ACAD-F-001: every pack row traces back to one institution, and no
-- statement here names a college. Plan: docs/stages/stage-01-plan.md, TG4.
--
-- Deletes inside a pack are deliberate console actions (Stage 9): a programme, term or course is
-- removed only after its dependants, so those foreign keys restrict. Units and outcomes belong to
-- their course and go with it. A profile that points at a removed row loses the link instead.

-- ---------------------------------------------------------------------------------------------
-- 6.2 institutions and grading schemes
-- ---------------------------------------------------------------------------------------------
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name text not null check (char_length(name) between 1 and 120),
  short_name text not null check (char_length(short_name) between 1 and 40),
  city text check (city is null or char_length(city) between 1 and 80),
  state text check (state is null or char_length(state) between 1 and 80),
  country char(2) not null check (country ~ '^[A-Z]{2}$'),
  -- An IANA zone name such as Asia/Kolkata (0.6); dates are worked out in it, never the server's.
  timezone text not null check (char_length(timezone) between 1 and 64),
  -- ISO weekdays, 1 = Monday to 7 = Sunday.
  weekend_days smallint[] not null default '{}'
    check (weekend_days <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(weekend_days) <= 7),
  min_attendance_percent smallint not null default 75 check (min_attendance_percent between 1 and 100),
  -- Linked below, once grading_schemes exists; the scheme must belong to this institution.
  grading_scheme_id uuid,
  -- A new college stays hidden until it is ready (Stage 1 clarification c).
  status text not null default 'hidden' check (status in ('active', 'hidden')),
  created_at timestamptz not null default now()
);

create table public.grading_schemes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80),
  mode text not null check (mode in ('absolute', 'relative')),
  -- [{letter, grade_points, passing, min_percent}]; min_percent only in absolute mode (6.2).
  entries jsonb not null
    check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) between 1 and 20),
  created_at timestamptz not null default now(),
  -- The target of the institution's composite key below.
  unique (id, institution_id)
);

create index grading_schemes_institution_id_idx on public.grading_schemes (institution_id);

alter table public.institutions
  add constraint institutions_grading_scheme_fk
  foreign key (grading_scheme_id, id) references public.grading_schemes (id, institution_id)
  on delete restrict;

-- ---------------------------------------------------------------------------------------------
-- 6.2 programmes, terms, courses, elective slots
-- ---------------------------------------------------------------------------------------------
create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete restrict,
  code text not null check (char_length(code) between 1 and 20),
  name text not null check (char_length(name) between 1 and 120),
  duration_semesters smallint not null check (duration_semesters between 1 and 12),
  -- The class group name prefix, such as "MCA 2026-29" (Stage 1 clarification a, 6.9).
  batch_label text check (batch_label is null or char_length(batch_label) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (institution_id, code),
  -- The target of calendar_events' composite key: an event's programme is of its institution.
  unique (id, institution_id)
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80),
  semester_number smallint not null check (semester_number between 1 and 12),
  -- The academic session as year and month, such as 2027-01.
  session text not null check (session ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  starts_on date not null,
  ends_on date not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  unique (programme_id, session, semester_number)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  code text not null check (char_length(code) between 1 and 20),
  name text not null check (char_length(name) between 1 and 200),
  short_name text not null check (char_length(short_name) between 1 and 40),
  -- other = project work.
  type text not null check (type in ('theory', 'lab', 'elective', 'other')),
  -- Null only for programme electives, which any of their slots' semesters can take.
  semester_number smallint check (semester_number between 1 and 12),
  lecture_hours smallint check (lecture_hours between 0 and 200),
  credits numeric(3, 1) check (credits >= 0),
  elective_group char(1) check (elective_group ~ '^[A-Z]$'),
  created_at timestamptz not null default now(),
  check (elective_group is null or type = 'elective'),
  check (semester_number is not null or type = 'elective'),
  unique (programme_id, code)
);

create table public.elective_slots (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  semester_number smallint not null check (semester_number between 1 and 12),
  name text not null check (char_length(name) between 1 and 40),
  elective_group char(1) not null check (elective_group ~ '^[A-Z]$'),
  credits numeric(3, 1) check (credits >= 0),
  created_at timestamptz not null default now(),
  unique (programme_id, name)
);

-- ---------------------------------------------------------------------------------------------
-- 6.2 curriculum: units and outcomes of a course
-- ---------------------------------------------------------------------------------------------
create table public.course_units (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  -- I, II, ... Saved syllabus progress points at a unit by this number (Stage 1 D6).
  unit_number text not null check (char_length(unit_number) between 1 and 10),
  title text not null check (char_length(title) between 1 and 200),
  topics text[] not null default '{}' check (cardinality(topics) <= 100),
  position smallint not null check (position >= 1),
  created_at timestamptz not null default now(),
  unique (course_id, unit_number)
);

create table public.course_outcomes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position smallint not null check (position >= 1),
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

-- ---------------------------------------------------------------------------------------------
-- 6.2 calendar events and pack versions
-- ---------------------------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete restrict,
  -- Null = every programme of the institution.
  programme_id uuid,
  -- Null = every session; otherwise year and month, such as 2027-01.
  session text check (session is null or session ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  -- Null = every semester of the session.
  semesters smallint[] check (
    semesters is null
    or (cardinality(semesters) between 1 and 12
        and semesters <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::smallint[])
  ),
  starts_on date not null,
  ends_on date not null,
  kind public.calendar_kind not null,
  title text not null check (char_length(title) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  foreign key (programme_id, institution_id) references public.programmes (id, institution_id)
    on delete restrict
);

-- 6.8: the calendar is read by institution and date.
create index calendar_events_institution_id_starts_on_idx
  on public.calendar_events (institution_id, starts_on);

-- The audit of pack publishes. Rows come only from the publish RPC (Stage 9).
create table public.pack_versions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete restrict,
  version integer not null check (version >= 1),
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz not null default now(),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  unique (institution_id, version)
);

-- ---------------------------------------------------------------------------------------------
-- profiles: the links to the pack (Stage 0 clarification b). The columns change only through
-- set_academic_context below; a removed pack row clears the link instead of blocking the delete.
-- ---------------------------------------------------------------------------------------------
alter table public.profiles
  add constraint profiles_institution_id_fkey
    foreign key (institution_id) references public.institutions (id) on delete set null,
  add constraint profiles_programme_id_fkey
    foreign key (programme_id) references public.programmes (id) on delete set null,
  add constraint profiles_current_term_id_fkey
    foreign key (current_term_id) references public.terms (id) on delete set null;

create index profiles_programme_id_idx on public.profiles (programme_id);
create index profiles_current_term_id_idx on public.profiles (current_term_id);

-- ---------------------------------------------------------------------------------------------
-- The caller's institution, for the "same institution" policies. SECURITY DEFINER so a policy
-- reads it without the profiles policies applying again; it returns only the caller's own value.
-- ---------------------------------------------------------------------------------------------
create function public.current_institution_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select institution_id from public.profiles where id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- 6.7 Row Level Security for the pack: students read published rows of their own institution;
-- any signed-in user reads active institutions (clarification d: onboarding step 1 runs before
-- the student has one); maintainers, admins and super admins read and write everything (7).
-- pack_versions: maintainer and above read; writes only through the publish RPC (Stage 9).
-- ---------------------------------------------------------------------------------------------
alter table public.institutions enable row level security;
alter table public.grading_schemes enable row level security;
alter table public.programmes enable row level security;
alter table public.terms enable row level security;
alter table public.courses enable row level security;
alter table public.elective_slots enable row level security;
alter table public.course_units enable row level security;
alter table public.course_outcomes enable row level security;
alter table public.calendar_events enable row level security;
alter table public.pack_versions enable row level security;

create policy institutions_select_member on public.institutions
for select to authenticated
using (status = 'active' or id = (select public.current_institution_id()));

create policy grading_schemes_select_member on public.grading_schemes
for select to authenticated
using (institution_id = (select public.current_institution_id()));

create policy programmes_select_member on public.programmes
for select to authenticated
using (institution_id = (select public.current_institution_id()));

create policy terms_select_member on public.terms
for select to authenticated
using (
  status = 'published'
  and exists (
    select 1 from public.programmes p
    where p.id = terms.programme_id
      and p.institution_id = (select public.current_institution_id())
  )
);

create policy courses_select_member on public.courses
for select to authenticated
using (
  exists (
    select 1 from public.programmes p
    where p.id = courses.programme_id
      and p.institution_id = (select public.current_institution_id())
  )
);

create policy elective_slots_select_member on public.elective_slots
for select to authenticated
using (
  exists (
    select 1 from public.programmes p
    where p.id = elective_slots.programme_id
      and p.institution_id = (select public.current_institution_id())
  )
);

create policy course_units_select_member on public.course_units
for select to authenticated
using (
  exists (
    select 1 from public.courses c
    join public.programmes p on p.id = c.programme_id
    where c.id = course_units.course_id
      and p.institution_id = (select public.current_institution_id())
  )
);

create policy course_outcomes_select_member on public.course_outcomes
for select to authenticated
using (
  exists (
    select 1 from public.courses c
    join public.programmes p on p.id = c.programme_id
    where c.id = course_outcomes.course_id
      and p.institution_id = (select public.current_institution_id())
  )
);

create policy calendar_events_select_member on public.calendar_events
for select to authenticated
using (
  status = 'published'
  and institution_id = (select public.current_institution_id())
);

-- Maintainer and above: read everything, drafts and hidden colleges included, and write it.
create policy institutions_select_maintainer on public.institutions
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy institutions_insert_maintainer on public.institutions
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy institutions_update_maintainer on public.institutions
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy institutions_delete_maintainer on public.institutions
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy grading_schemes_select_maintainer on public.grading_schemes
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy grading_schemes_insert_maintainer on public.grading_schemes
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy grading_schemes_update_maintainer on public.grading_schemes
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy grading_schemes_delete_maintainer on public.grading_schemes
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy programmes_select_maintainer on public.programmes
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy programmes_insert_maintainer on public.programmes
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy programmes_update_maintainer on public.programmes
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy programmes_delete_maintainer on public.programmes
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy terms_select_maintainer on public.terms
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy terms_insert_maintainer on public.terms
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy terms_update_maintainer on public.terms
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy terms_delete_maintainer on public.terms
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy courses_select_maintainer on public.courses
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy courses_insert_maintainer on public.courses
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy courses_update_maintainer on public.courses
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy courses_delete_maintainer on public.courses
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy elective_slots_select_maintainer on public.elective_slots
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy elective_slots_insert_maintainer on public.elective_slots
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy elective_slots_update_maintainer on public.elective_slots
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy elective_slots_delete_maintainer on public.elective_slots
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy course_units_select_maintainer on public.course_units
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_units_insert_maintainer on public.course_units
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_units_update_maintainer on public.course_units
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_units_delete_maintainer on public.course_units
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy course_outcomes_select_maintainer on public.course_outcomes
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_outcomes_insert_maintainer on public.course_outcomes
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_outcomes_update_maintainer on public.course_outcomes
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy course_outcomes_delete_maintainer on public.course_outcomes
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy calendar_events_select_maintainer on public.calendar_events
for select to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy calendar_events_insert_maintainer on public.calendar_events
for insert to authenticated with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy calendar_events_update_maintainer on public.calendar_events
for update to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin'))) with check ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));
create policy calendar_events_delete_maintainer on public.calendar_events
for delete to authenticated using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

create policy pack_versions_select_maintainer on public.pack_versions
for select to authenticated
using ((select public.has_platform_role('maintainer', 'admin', 'super_admin')));

-- ---------------------------------------------------------------------------------------------
-- RPC set_academic_context: onboarding steps 1 and 2 and Settings > Academics (D4). Step 1 sends
-- the institution alone; step 2 adds the programme and the term. The institution is active, the
-- programme is its own, and the term is published and belongs to the programme.
-- Errors: 42501 not signed in; 22023 a choice that doesn't fit (the server action shows a
-- generic message and the onboarding step reloads its lists).
-- ---------------------------------------------------------------------------------------------
create function public.set_academic_context(
  p_institution_id uuid,
  p_programme_id uuid default null,
  p_term_id uuid default null
)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.institutions where id = p_institution_id and status = 'active'
  ) then
    raise exception 'institution is not available' using errcode = '22023';
  end if;

  if p_programme_id is not null and not exists (
    select 1 from public.programmes where id = p_programme_id and institution_id = p_institution_id
  ) then
    raise exception 'programme does not belong to the institution' using errcode = '22023';
  end if;

  if p_term_id is not null and (
    p_programme_id is null
    or not exists (
      select 1 from public.terms
      where id = p_term_id and programme_id = p_programme_id and status = 'published'
    )
  ) then
    raise exception 'term is not available for the programme' using errcode = '22023';
  end if;

  update public.profiles
  set institution_id = p_institution_id,
      programme_id = p_programme_id,
      current_term_id = p_term_id
  where id = caller;

  if not found then
    raise exception 'no profile for the caller' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPC record_consent: /welcome, for sign-ups that arrive without consent (Google, AUTH-F-002).
-- Sets the display name, age_confirmed_at and terms_version, only while consent is still
-- missing. The name gets the core rule (clarification h): trimmed, inner whitespace runs become
-- one space, 2 to 60 characters, no control characters.
-- Errors: 42501 not signed in; 22023 a bad name or terms version; 55000 consent already given.
-- ---------------------------------------------------------------------------------------------
create function public.record_consent(p_display_name text, p_terms_version text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
  name text := regexp_replace(
    regexp_replace(coalesce(p_display_name, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'),
    '[[:space:]]+', ' ', 'g');
  terms text := btrim(coalesce(p_terms_version, ''));
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if char_length(name) not between 2 and 60 or name ~ '[[:cntrl:]]' then
    raise exception 'display name does not meet the rules' using errcode = '22023';
  end if;

  if char_length(terms) not between 1 and 40 then
    raise exception 'terms version is missing' using errcode = '22023';
  end if;

  update public.profiles
  set display_name = name,
      age_confirmed_at = now(),
      terms_version = terms
  where id = caller
    and age_confirmed_at is null;

  if not found then
    if exists (select 1 from public.profiles where id = caller) then
      raise exception 'consent already recorded' using errcode = '55000';
    end if;
    raise exception 'no profile for the caller' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Grants (explicit; RLS decides the rows). anon reads nothing from the pack.
-- ---------------------------------------------------------------------------------------------
grant select, insert, update, delete on public.institutions, public.grading_schemes,
  public.programmes, public.terms, public.courses, public.elective_slots, public.course_units,
  public.course_outcomes, public.calendar_events to authenticated;
grant select on public.pack_versions to authenticated;

-- The service role (server/internal only, SEC-S-011) bypasses RLS but still needs grants.
grant select, insert, update, delete on public.institutions, public.grading_schemes,
  public.programmes, public.terms, public.courses, public.elective_slots, public.course_units,
  public.course_outcomes, public.calendar_events, public.pack_versions to service_role;

revoke execute on function public.current_institution_id() from public, anon;
revoke execute on function public.set_academic_context(uuid, uuid, uuid) from public, anon;
revoke execute on function public.record_consent(text, text) from public, anon;
grant execute on function public.current_institution_id() to authenticated, service_role;
grant execute on function public.set_academic_context(uuid, uuid, uuid) to authenticated;
grant execute on function public.record_consent(text, text) to authenticated;
