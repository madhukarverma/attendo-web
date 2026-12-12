-- Stage 1 TG3: the NIT Trichy college pack from supabase/seed (spec 6.9, 6.2, 20.3). CI applies
-- the seed twice (supabase db reset, then psql), so these counts also prove the files are
-- idempotent (Stage 1 D5). Expected numbers come from spec 6.9 and the CSVs in seed/.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

select results_eq(
  $$ select slug, status, timezone, weekend_days, min_attendance_percent from public.institutions $$,
  $$ values ('nitt'::text, 'active'::text, 'Asia/Kolkata'::text, '{6,7}'::smallint[], 75::smallint) $$,
  '6.9 one college, NIT Trichy: active, Asia/Kolkata, weekends Saturday and Sunday, 75% minimum'
);
select results_eq(
  $$ select g.mode, jsonb_array_length(g.entries) from public.institutions i
     join public.grading_schemes g on g.id = i.grading_scheme_id and g.institution_id = i.id $$,
  $$ values ('relative'::text, 7) $$,
  '6.9 the college links its own relative grading scheme with 7 letters'
);
select results_eq(
  $$ select code, duration_semesters, batch_label from public.programmes $$,
  $$ values ('MCA'::text, 6::smallint, 'MCA 2026-29'::text) $$,
  '6.9 one programme, MCA over 6 semesters, with the class group prefix (clarification a)'
);
select results_eq(
  $$ select semester_number, session, starts_on, ends_on, status from public.terms order by starts_on $$,
  $$ values (1::smallint, '2026-07'::text, '2026-08-13'::date, '2026-12-17'::date, 'published'::text),
            (2::smallint, '2027-01'::text, '2027-01-04'::date, '2027-05-14'::date, 'published'::text) $$,
  '6.9 two published terms: July 2026 Semester I and January 2027 Semester II, with their dates'
);
select is((select count(*)::int from public.courses), 59,
  '6.9 all 59 courses of the programme');
select is((select count(*)::int from public.courses where type = 'elective' and semester_number is null), 26,
  '6.9 the 26 programme electives have no semester');
select is((select count(*)::int from public.courses where lecture_hours is null), (select count(*)::int from public.courses where type in ('lab', 'other') or code in ('CA725', 'CA727')),
  '6.9 a blank lecture_hours is null: labs, project work, CA725 and CA727');
select results_eq(
  $$ select semester_number, name, elective_group from public.elective_slots order by semester_number, name $$,
  $$ values (3::smallint, 'Elective-I'::text, 'A'::bpchar), (4::smallint, 'Elective-II'::text, 'A'::bpchar),
            (4::smallint, 'Elective-III'::text, 'B'::bpchar), (5::smallint, 'Elective-IV'::text, 'C'::bpchar),
            (5::smallint, 'Elective-V'::text, 'D'::bpchar) $$,
  '6.9 the 5 elective slots with their semesters and groups'
);
select is((select count(distinct course_id)::int from public.course_units), 57,
  '6.9 units for the 57 courses with a syllabus page');
select ok(not exists (
    select 1 from public.course_units u join public.courses c on c.id = u.course_id
    where c.code in ('CA749', 'CA750')),
  '6.9 the project courses CA749 and CA750 have no units');
select is((select count(*)::int from public.course_units), 249,
  '20.3 249 units once topics are split');
select is((select count(*)::int from public.course_outcomes), 201,
  '6.9 201 course outcomes');
select results_eq(
  $$ select session, count(*)::int from public.calendar_events where status = 'published' group by session order by session $$,
  $$ values ('2026-07'::text, 31), ('2027-01'::text, 42) $$,
  '6.9 the two calendars: 31 events for 2026-07 and 42 for 2027-01, all published'
);
select is_empty(
  $$ select title from public.calendar_events
     where session = '2027-01' and title ilike '%project%' and not (semesters @> '{6}'::smallint[]) $$,
  '6.9 the Project Phase II rows of 2027-01 are tagged for Semester VI, so Semester II never sees them'
);

select * from finish();
rollback;
