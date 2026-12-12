-- Stage 1 TG4: the college pack tables (6.2), their RLS (6.7 with Stage 1 clarification d) for
-- every platform role, ACAD-F-001 (two institutions never see each other's pack), the table
-- checks, and the onboarding RPCs set_academic_context and record_consent (4.6). Pack edits need
-- a staff role and an aal2 (MFA) session (SEC-S-006), so the editing claims below carry aal2.
begin;
create extension if not exists pgtap with schema extensions;
select plan(89);

-- Start from an empty pack (the seeded NIT Trichy rows come back at rollback), so the counts below
-- see only the two test colleges.
delete from public.course_outcomes;
delete from public.course_units;
delete from public.calendar_events;
delete from public.elective_slots;
delete from public.courses;
delete from public.terms;
delete from public.pack_versions;
update public.institutions set grading_scheme_id = null;
delete from public.grading_schemes;
delete from public.programmes;
delete from public.institutions;

-- Two colleges: A is active, B is hidden. Each has one of every pack row, plus a draft term and
-- a draft calendar event.
insert into public.institutions (id, slug, name, short_name, country, timezone, weekend_days, status) values
  ('10000000-0000-4000-8000-00000000000a', 'college-a', 'College A', 'A', 'IN', 'Asia/Kolkata', '{6,7}', 'active'),
  ('10000000-0000-4000-8000-00000000000b', 'college-b', 'College B', 'B', 'IN', 'Asia/Kolkata', '{7}', 'hidden');
insert into public.grading_schemes (id, institution_id, name, mode, entries) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'A grading', 'relative',
   '[{"letter":"S","grade_points":10,"passing":true}]'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'B grading', 'absolute',
   '[{"letter":"O","grade_points":10,"passing":true,"min_percent":90}]');
update public.institutions set grading_scheme_id = '20000000-0000-4000-8000-00000000000a'
where id = '10000000-0000-4000-8000-00000000000a';
insert into public.programmes (id, institution_id, code, name, duration_semesters, batch_label) values
  ('30000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', 'MCA', 'Programme A', 6, 'MCA 2026-29'),
  ('30000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', 'MCA', 'Programme B', 4, null);
insert into public.terms (id, programme_id, name, semester_number, session, starts_on, ends_on, status) values
  ('40000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', 'A published', 1, '2026-07', '2026-08-13', '2026-12-17', 'published'),
  ('40000000-0000-4000-8000-0000000000ad', '30000000-0000-4000-8000-00000000000a', 'A draft', 2, '2027-01', '2027-01-04', '2027-05-14', 'draft'),
  ('40000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-00000000000b', 'B published', 1, '2026-07', '2026-08-01', '2026-12-01', 'published');
insert into public.courses (id, programme_id, code, name, short_name, type, semester_number, lecture_hours, credits) values
  ('50000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', 'CA701', 'Course A', 'CrsA', 'theory', 1, 45, 3),
  ('50000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-00000000000b', 'CB701', 'Course B', 'CrsB', 'lab', 1, null, 2);
insert into public.elective_slots (id, programme_id, semester_number, name, elective_group, credits) values
  ('60000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', 3, 'Elective-I', 'A', 3),
  ('60000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-00000000000b', 3, 'Elective-I', 'A', 3);
insert into public.course_units (id, course_id, unit_number, title, topics, position) values
  ('70000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-00000000000a', 'I', 'Unit A', '{one,two}', 1),
  ('70000000-0000-4000-8000-00000000000b', '50000000-0000-4000-8000-00000000000b', 'I', 'Unit B', '{}', 1);
insert into public.course_outcomes (id, course_id, position, text) values
  ('80000000-0000-4000-8000-00000000000a', '50000000-0000-4000-8000-00000000000a', 1, 'Outcome A'),
  ('80000000-0000-4000-8000-00000000000b', '50000000-0000-4000-8000-00000000000b', 1, 'Outcome B');
insert into public.calendar_events (id, institution_id, programme_id, session, semesters, starts_on, ends_on, kind, title, status) values
  ('90000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000a', '2026-07', '{1}', '2026-08-13', '2026-08-13', 'classes_start', 'A starts', 'published'),
  ('90000000-0000-4000-8000-0000000000ad', '10000000-0000-4000-8000-00000000000a', null, null, null, '2026-10-02', '2026-10-02', 'holiday', 'A draft', 'draft'),
  ('90000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-00000000000b', null, null, null, '2026-08-01', '2026-08-01', 'classes_start', 'B starts', 'published');
insert into public.pack_versions (institution_id, version, notes) values
  ('10000000-0000-4000-8000-00000000000a', 1, 'first');

-- People: a student of each college, one who hasn't picked a college, and one of every staff role
-- (staff have no college). The sign-up trigger makes each profile, without consent.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'student.a@example.com'),
  ('00000000-0000-4000-8000-0000000000b1', 'student.b@example.com'),
  ('00000000-0000-4000-8000-0000000000c1', 'newcomer@example.com'),
  ('00000000-0000-4000-8000-0000000000e2', 'moderator@example.com'),
  ('00000000-0000-4000-8000-0000000000e3', 'maintainer@example.com'),
  ('00000000-0000-4000-8000-0000000000e4', 'developer@example.com'),
  ('00000000-0000-4000-8000-0000000000e5', 'admin@example.com'),
  ('00000000-0000-4000-8000-0000000000e6', 'superadmin@example.com');
update public.profiles set institution_id = '10000000-0000-4000-8000-00000000000a',
  programme_id = '30000000-0000-4000-8000-00000000000a', current_term_id = '40000000-0000-4000-8000-00000000000a'
where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set institution_id = '10000000-0000-4000-8000-00000000000b',
  programme_id = '30000000-0000-4000-8000-00000000000b', current_term_id = '40000000-0000-4000-8000-00000000000b'
where id = '00000000-0000-4000-8000-0000000000b1';
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-0000000000e2', 'moderator'),
  ('00000000-0000-4000-8000-0000000000e3', 'maintainer'),
  ('00000000-0000-4000-8000-0000000000e4', 'developer'),
  ('00000000-0000-4000-8000-0000000000e5', 'admin'),
  ('00000000-0000-4000-8000-0000000000e6', 'super_admin');

-- ---------------------------------------------------------------------------------------------
-- Table checks (as the owner of the tables)
-- ---------------------------------------------------------------------------------------------
select throws_ok($$ insert into public.courses (programme_id, code, name, short_name, type, semester_number, elective_group)
  values ('30000000-0000-4000-8000-00000000000a', 'X1', 'X', 'X', 'theory', 1, 'A') $$, '23514', null,
  '6.2 only an elective has an elective group');
select throws_ok($$ insert into public.courses (programme_id, code, name, short_name, type)
  values ('30000000-0000-4000-8000-00000000000a', 'X2', 'X', 'X', 'theory') $$, '23514', null,
  '6.2 only a programme elective has no semester');
select throws_ok($$ insert into public.terms (programme_id, name, semester_number, session, starts_on, ends_on)
  values ('30000000-0000-4000-8000-00000000000a', 'T', 3, '2027-7', '2027-07-01', '2027-11-01') $$, '23514', null,
  '6.2 a term session is year and month, such as 2027-01');
select throws_ok($$ insert into public.terms (programme_id, name, semester_number, session, starts_on, ends_on)
  values ('30000000-0000-4000-8000-00000000000a', 'T', 3, '2027-07', '2027-11-01', '2027-07-01') $$, '23514', null,
  '6.2 a term ends on or after its start');
select throws_ok($$ insert into public.institutions (slug, name, short_name, country, timezone, weekend_days)
  values ('college-c', 'C', 'C', 'IN', 'Asia/Kolkata', '{0}') $$, '23514', null,
  '6.2 weekend days are ISO weekdays 1 to 7');
select throws_ok($$ insert into public.calendar_events (institution_id, programme_id, starts_on, ends_on, kind, title)
  values ('10000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-00000000000b', '2026-09-01', '2026-09-01', 'event', 'X') $$,
  '23503', null,
  'ACAD-F-001 a calendar event''s programme belongs to the event''s institution');
select throws_ok($$ update public.institutions set grading_scheme_id = '20000000-0000-4000-8000-00000000000b'
  where id = '10000000-0000-4000-8000-00000000000a' $$, '23503', null,
  'ACAD-F-001 an institution''s grading scheme is its own');
select throws_ok($$ update public.profiles set institution_id = '10000000-0000-4000-8000-0000000000ff'
  where id = '00000000-0000-4000-8000-0000000000c1' $$, '23503', null,
  'Stage 0 clarification b: a profile points only at a real institution');

-- ---------------------------------------------------------------------------------------------
-- Student of college A
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);
select results_eq($$ select id from public.institutions $$,
  $$ values ('10000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees active colleges only, never a hidden one');
select results_eq($$ select id from public.programmes $$,
  $$ values ('30000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s programmes');
select results_eq($$ select id from public.terms $$,
  $$ values ('40000000-0000-4000-8000-00000000000a'::uuid) $$,
  '6.7 a student sees published terms of their own college, not drafts');
select results_eq($$ select id from public.courses $$,
  $$ values ('50000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s courses');
select results_eq($$ select id from public.elective_slots $$,
  $$ values ('60000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s elective slots');
select results_eq($$ select id from public.course_units $$,
  $$ values ('70000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s course units');
select results_eq($$ select id from public.course_outcomes $$,
  $$ values ('80000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s course outcomes');
select results_eq($$ select id from public.grading_schemes $$,
  $$ values ('20000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ACAD-F-001 a student sees only their own college''s grading scheme');
select results_eq($$ select id from public.calendar_events $$,
  $$ values ('90000000-0000-4000-8000-00000000000a'::uuid) $$,
  '6.7 a student sees published calendar events of their own college, not drafts');
select is((select count(*)::int from public.pack_versions), 0,
  '6.7 a student cannot read pack versions');
select throws_ok($$ insert into public.courses (programme_id, code, name, short_name, type, semester_number)
  values ('30000000-0000-4000-8000-00000000000a', 'S1', 'S', 'S', 'theory', 1) $$, '42501', null,
  '7 a student cannot add to a college pack');
update public.terms set name = 'Edited by student' where id = '40000000-0000-4000-8000-00000000000a';
delete from public.course_outcomes where id = '80000000-0000-4000-8000-00000000000a';
update public.institutions set min_attendance_percent = 50 where id = '10000000-0000-4000-8000-00000000000a';
select throws_ok($$ insert into public.pack_versions (institution_id, version) values ('10000000-0000-4000-8000-00000000000a', 2) $$,
  '42501', null, '6.7 a student cannot write pack versions');

-- ---------------------------------------------------------------------------------------------
-- Student of hidden college B: the other half of ACAD-F-001
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000b1", "role": "authenticated"}', true);
select results_eq($$ select id from public.institutions order by id $$,
  $$ values ('10000000-0000-4000-8000-00000000000a'::uuid), ('10000000-0000-4000-8000-00000000000b'::uuid) $$,
  'clarification d: a student sees active colleges and their own, even while it is hidden');
select results_eq($$ select id from public.programmes $$,
  $$ values ('30000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s programmes');
select results_eq($$ select id from public.terms $$,
  $$ values ('40000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s terms');
select results_eq($$ select id from public.courses $$,
  $$ values ('50000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s courses');
select results_eq($$ select id from public.course_units $$,
  $$ values ('70000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s units');
select results_eq($$ select id from public.course_outcomes $$,
  $$ values ('80000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s outcomes');
select results_eq($$ select id from public.elective_slots $$,
  $$ values ('60000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s elective slots');
select results_eq($$ select id from public.calendar_events $$,
  $$ values ('90000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s calendar');
select results_eq($$ select id from public.grading_schemes $$,
  $$ values ('20000000-0000-4000-8000-00000000000b'::uuid) $$,
  'ACAD-F-001 a hidden college''s student never sees another college''s grading scheme');

-- ---------------------------------------------------------------------------------------------
-- A signed-in user with no college yet (onboarding step 1)
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}', true);
select results_eq($$ select id from public.institutions $$,
  $$ values ('10000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ONB-F-001 a newcomer sees the active colleges to pick from');
select is((select count(*)::int from public.programmes) + (select count(*)::int from public.terms)
  + (select count(*)::int from public.courses) + (select count(*)::int from public.calendar_events), 0,
  '6.7 a newcomer sees no other pack rows until they pick a college');

-- set_academic_context: allow cases
select lives_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a') $$,
  'ONB-F-001 onboarding step 1 saves the college alone');
select results_eq($$ select id from public.programmes $$,
  $$ values ('30000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ONB-F-002 after step 1 the student sees the college''s programmes');
select lives_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a',
  '30000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-00000000000a') $$,
  'ONB-F-002 onboarding step 2 saves the programme and a published term');
select results_eq($$ select institution_id, programme_id, current_term_id from public.profiles $$,
  $$ values ('10000000-0000-4000-8000-00000000000a'::uuid, '30000000-0000-4000-8000-00000000000a'::uuid,
             '40000000-0000-4000-8000-00000000000a'::uuid) $$,
  'ONB-F-002 the profile holds the college, programme and term');
-- set_academic_context: deny cases
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a',
  '30000000-0000-4000-8000-00000000000b', null) $$, '22023', null,
  'SEC-S-023 set_academic_context refuses another college''s programme');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a',
  '30000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-0000000000ad') $$, '22023', null,
  'SEC-S-023 set_academic_context refuses a draft term');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a',
  '30000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-00000000000b') $$, '22023', null,
  'SEC-S-023 set_academic_context refuses another programme''s term');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a',
  null, '40000000-0000-4000-8000-00000000000a') $$, '22023', null,
  'SEC-S-023 set_academic_context refuses a term without its programme');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000b') $$, '22023', null,
  'ACAD-F-001 set_academic_context refuses a hidden college');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-0000000000ff') $$, '22023', null,
  'SEC-S-023 set_academic_context refuses an unknown college');
select results_eq($$ select current_term_id from public.profiles $$,
  $$ values ('40000000-0000-4000-8000-00000000000a'::uuid) $$,
  'SEC-S-023 a refused call leaves the profile as it was');
select lives_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a') $$,
  'ONB-F-005 going back to step 1 saves the college again');
select results_eq($$ select programme_id, current_term_id from public.profiles $$,
  $$ values (null::uuid, null::uuid) $$,
  'ONB-F-005 a college saved alone clears the programme and term, so step 2 comes next');
select throws_ok($$ update public.profiles set institution_id = '10000000-0000-4000-8000-00000000000b' $$, '42501', null,
  'Stage 0 clarification b: the college link changes only through the RPC');

-- record_consent: allow and deny cases (the newcomer signed up without consent)
select throws_ok($$ select public.record_consent('A', 'v1') $$, '22023', null,
  'AUTH-F-002 record_consent refuses a name under 2 characters');
select throws_ok($$ select public.record_consent(repeat('n', 61), 'v1') $$, '22023', null,
  'AUTH-F-002 record_consent refuses a name over 60 characters');
select throws_ok($$ select public.record_consent(E'Asha\u0007Rao', 'v1') $$, '22023', null,
  'AUTH-F-002 record_consent refuses control characters in a name');
select throws_ok($$ select public.record_consent(E'Asha\u0085Rao', 'v1') $$, '22023', null,
  'AUTH-F-002 record_consent refuses C1 control characters too, like the core rule');
select throws_ok($$ select public.record_consent(E'\u00a0A\u00a0', 'v1') $$, '22023', null,
  'AUTH-F-002 record_consent trims Unicode spaces before it counts characters');
select throws_ok($$ select public.record_consent('Asha Rao', '  ') $$, '22023', null,
  'AUTH-F-002 record_consent needs a terms version');
select is((select age_confirmed_at from public.profiles), null,
  'AUTH-F-002 a refused consent records nothing');
select lives_ok($$ select public.record_consent(E'\u00a0 Asha \t\u202f Rao \ufeff', 'v1') $$,
  'AUTH-F-002 /welcome records the age confirmation and the terms');
select results_eq($$ select display_name, terms_version, age_confirmed_at is not null from public.profiles $$,
  $$ values ('Asha Rao', 'v1', true) $$,
  'AUTH-F-002 the name is trimmed with inner spaces (Unicode ones too) collapsed, and consent is stored');
select throws_ok($$ select public.record_consent('Someone Else', 'v2') $$, '55000', null,
  'AUTH-F-002 consent is recorded once; a second call is refused');

-- ---------------------------------------------------------------------------------------------
-- Staff roles (section 7): only maintainer, admin and super admin see drafts and edit packs
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e2", "role": "authenticated", "aal": "aal2"}', true);
select is((select count(*)::int from public.terms), 0,
  '7 a moderator with no college sees no terms');
select is((select count(*)::int from public.institutions), 1,
  '7 a moderator sees only the active college');
select throws_ok($$ insert into public.programmes (institution_id, code, name, duration_semesters)
  values ('10000000-0000-4000-8000-00000000000a', 'M1', 'M', 2) $$, '42501', null,
  '7 a moderator cannot edit a college pack, even with MFA');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e4", "role": "authenticated", "aal": "aal2"}', true);
select is((select count(*)::int from public.calendar_events), 0,
  '7 a developer with no college sees no calendar events');
select throws_ok($$ insert into public.programmes (institution_id, code, name, duration_semesters)
  values ('10000000-0000-4000-8000-00000000000a', 'D1', 'D', 2) $$, '42501', null,
  '7 a developer cannot edit a college pack, even with MFA');
select is((select count(*)::int from public.pack_versions), 0,
  '6.7 a developer cannot read pack versions');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e3", "role": "authenticated", "aal": "aal1"}', true);
select is((select count(*)::int from public.institutions), 2,
  '7 a maintainer sees hidden colleges too');
select throws_ok($$ insert into public.programmes (institution_id, code, name, duration_semesters)
  values ('10000000-0000-4000-8000-00000000000a', 'P1', 'P', 2) $$, '42501', null,
  'SEC-S-006 a maintainer without MFA (aal1) cannot edit a college pack');
update public.terms set name = 'Edited at aal1' where id = '40000000-0000-4000-8000-00000000000a';
select is((select count(*)::int from public.terms where name = 'Edited at aal1'), 0,
  'SEC-S-006 a maintainer''s update without MFA changes nothing');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e3", "role": "authenticated", "aal": "aal2"}', true);
select is((select count(*)::int from public.terms), 3,
  '7 a maintainer sees draft terms');
select is((select count(*)::int from public.calendar_events), 3,
  '7 a maintainer sees draft calendar events');
select is((select count(*)::int from public.pack_versions), 1,
  '6.7 a maintainer reads pack versions');
select lives_ok($$ insert into public.courses (id, programme_id, code, name, short_name, type, semester_number)
  values ('50000000-0000-4000-8000-0000000000e3', '30000000-0000-4000-8000-00000000000b', 'CB702', 'M', 'M', 'theory', 2) $$,
  '7 a maintainer adds a course');
update public.courses set name = 'Edited by maintainer' where id = '50000000-0000-4000-8000-0000000000e3';
select is((select name from public.courses where id = '50000000-0000-4000-8000-0000000000e3'), 'Edited by maintainer',
  '7 a maintainer edits a course');
delete from public.courses where id = '50000000-0000-4000-8000-0000000000e3';
select is((select count(*)::int from public.courses where id = '50000000-0000-4000-8000-0000000000e3'), 0,
  '7 a maintainer deletes a course');
update public.terms set status = 'published' where id = '40000000-0000-4000-8000-0000000000ad';
select is((select status from public.terms where id = '40000000-0000-4000-8000-0000000000ad'), 'published',
  '7 a maintainer publishes a draft term');
select throws_ok($$ insert into public.pack_versions (institution_id, version) values ('10000000-0000-4000-8000-00000000000a', 2) $$,
  '42501', null, '6.7 a maintainer writes pack versions only through the publish RPC');
select throws_ok($$ delete from public.programmes where id = '30000000-0000-4000-8000-00000000000b' $$, '23503', null,
  '6.2 a programme with terms and courses cannot be deleted by mistake');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e5", "role": "authenticated", "aal": "aal2"}', true);
select is((select count(*)::int from public.institutions), 2,
  '7 an admin sees hidden colleges too');
select lives_ok($$ update public.calendar_events set title = 'Edited by admin' where id = '90000000-0000-4000-8000-0000000000ad' $$,
  '7 an admin edits a calendar event');
select is((select title from public.calendar_events where id = '90000000-0000-4000-8000-0000000000ad'), 'Edited by admin',
  '7 an admin''s calendar edit is saved');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000e6", "role": "authenticated", "aal": "aal2"}', true);
select is((select count(*)::int from public.course_units), 2,
  '7 a super admin sees every college''s units');
select lives_ok($$ insert into public.course_outcomes (course_id, position, text)
  values ('50000000-0000-4000-8000-00000000000b', 2, 'Added by super admin') $$,
  '7 a super admin adds a course outcome');

-- ---------------------------------------------------------------------------------------------
-- Anonymous visitors read nothing from the pack and call neither RPC
-- ---------------------------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select count(*) from public.institutions $$, '42501', null,
  '6.7 an anonymous visitor cannot read colleges');
select throws_ok($$ select count(*) from public.courses $$, '42501', null,
  '6.7 an anonymous visitor cannot read courses');
select throws_ok($$ select count(*) from public.calendar_events $$, '42501', null,
  '6.7 an anonymous visitor cannot read the calendar');
select throws_ok($$ select public.set_academic_context('10000000-0000-4000-8000-00000000000a') $$, '42501', null,
  '4.6 an anonymous visitor cannot call set_academic_context');
select throws_ok($$ select public.record_consent('Asha Rao', 'v1') $$, '42501', null,
  '4.6 an anonymous visitor cannot call record_consent');

-- Grants: anon has none on any pack table; the service role only reads the pack.
reset role;
select is_empty(
  $$ select t from unnest(array['institutions', 'grading_schemes', 'programmes', 'terms', 'courses',
       'elective_slots', 'course_units', 'course_outcomes', 'calendar_events', 'pack_versions']) t
     where has_table_privilege('anon', 'public.' || t, 'select, insert, update, delete') $$,
  '6.7 anon has no privilege on any pack table');
select is_empty(
  $$ select t from unnest(array['institutions', 'grading_schemes', 'programmes', 'terms', 'courses',
       'elective_slots', 'course_units', 'course_outcomes', 'calendar_events', 'pack_versions']) t
     where has_table_privilege('service_role', 'public.' || t, 'insert, update, delete')
        or not has_table_privilege('service_role', 'public.' || t, 'select') $$,
  'SEC-S-011 the service role reads the pack and writes none of it');
select ok(not has_table_privilege('authenticated', 'public.pack_versions', 'insert, update, delete'),
  '6.7 pack versions are written only through the publish RPC (Stage 9)');

-- ---------------------------------------------------------------------------------------------
-- Checks the student edits above had no effect
-- ---------------------------------------------------------------------------------------------
reset role;
select is((select name from public.terms where id = '40000000-0000-4000-8000-00000000000a'), 'A published',
  '7 a student''s update to a term changes nothing');
select is((select count(*)::int from public.course_outcomes where id = '80000000-0000-4000-8000-00000000000a'), 1,
  '7 a student''s delete of an outcome changes nothing');
select is((select min_attendance_percent from public.institutions where id = '10000000-0000-4000-8000-00000000000a'), 75::smallint,
  '7 a student cannot change their college''s attendance minimum');

select * from finish();
rollback;
