-- Stage 3 TG4: the calendar link (CAL-F-010 items 2 and 7, ADR-0011): ical_tokens, whose hash is
-- written and never read back (6.5, 6.7), and ical_feed, which gives a visitor who has the hash
-- that one student's feed rows.
--
-- a1 has a term with subjects, classes and events, b1 studies at another college, c1 has no term
-- yet, and d1's term isn't published any more.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into public.institutions (id, slug, name, short_name, country, timezone, weekend_days, status) values
  ('15000000-0000-4000-8000-000000000001', 'feed-college', 'Feed College', 'FC', 'IN', 'Asia/Kolkata', '{6,7}', 'active'),
  ('15000000-0000-4000-8000-000000000002', 'other-college', 'Other College', 'OC', 'AE', 'Asia/Dubai', '{5,6}', 'active');
insert into public.programmes (id, institution_id, code, name, duration_semesters) values
  ('35000000-0000-4000-8000-000000000001', '15000000-0000-4000-8000-000000000001', 'P', 'Programme P', 6),
  ('35000000-0000-4000-8000-000000000002', '15000000-0000-4000-8000-000000000002', 'Q', 'Programme Q', 4);
insert into public.terms (id, programme_id, name, semester_number, session, starts_on, ends_on, status) values
  ('45000000-0000-4000-8000-000000000001', '35000000-0000-4000-8000-000000000001', 'Current', 2, '2027-01', '2027-01-04', '2027-05-14', 'published'),
  ('45000000-0000-4000-8000-000000000002', '35000000-0000-4000-8000-000000000001', 'Earlier', 1, '2026-07', '2026-08-13', '2026-12-17', 'published'),
  ('45000000-0000-4000-8000-000000000003', '35000000-0000-4000-8000-000000000001', 'Draft', 3, '2027-07', '2027-08-01', '2027-12-01', 'draft'),
  ('45000000-0000-4000-8000-000000000004', '35000000-0000-4000-8000-000000000002', 'Theirs', 1, '2027-01', '2027-01-10', '2027-05-20', 'published');
insert into public.courses (id, programme_id, code, name, short_name, type, semester_number) values
  ('55000000-0000-4000-8000-000000000001', '35000000-0000-4000-8000-000000000001', 'P201', 'Networks', 'CN', 'theory', 2);
insert into public.calendar_events (id, institution_id, programme_id, session, semesters, starts_on, ends_on, kind, title, note, status) values
  ('65000000-0000-4000-8000-000000000001', '15000000-0000-4000-8000-000000000001', null, '2027-01', null, '2027-01-04', '2027-01-04', 'classes_start', 'Classes begin', 'A note', 'published'),
  ('65000000-0000-4000-8000-000000000002', '15000000-0000-4000-8000-000000000001', '35000000-0000-4000-8000-000000000001', '2027-01', '{2,4}', '2027-05-03', '2027-05-14', 'exam', 'End semester exams', null, 'published'),
  ('65000000-0000-4000-8000-000000000003', '15000000-0000-4000-8000-000000000001', null, '2027-01', null, '2027-02-01', '2027-02-01', 'holiday', 'Not decided yet', null, 'draft'),
  ('65000000-0000-4000-8000-000000000004', '15000000-0000-4000-8000-000000000002', null, '2027-01', null, '2027-02-02', '2027-02-02', 'holiday', 'Another college''s', null, 'published');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000004a1', 'feed.a@example.com', '{"display_name": "Asha"}'),
  ('00000000-0000-4000-8000-0000000004b1', 'feed.b@example.com', '{"display_name": "Bilal"}'),
  ('00000000-0000-4000-8000-0000000004c1', 'feed.c@example.com', '{"display_name": "Charu"}'),
  ('00000000-0000-4000-8000-0000000004d1', 'feed.d@example.com', '{"display_name": "Dev"}');
update public.profiles p
set institution_id = t.institution_id::uuid, programme_id = t.programme_id::uuid, current_term_id = t.term_id::uuid
from (values
  ('a1', '15000000-0000-4000-8000-000000000001', '35000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-000000000001'),
  ('b1', '15000000-0000-4000-8000-000000000002', '35000000-0000-4000-8000-000000000002', '45000000-0000-4000-8000-000000000004'),
  ('d1', '15000000-0000-4000-8000-000000000001', '35000000-0000-4000-8000-000000000001', '45000000-0000-4000-8000-000000000003')
) as t (student, institution_id, programme_id, term_id)
where p.id = ('00000000-0000-4000-8000-0000000004' || t.student)::uuid;

insert into public.subjects (id, user_id, term_id, course_id, name, type, target_percent, color_index, archived_at, deleted_at, client_updated_at) values
  ('66000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000004a1', '45000000-0000-4000-8000-000000000001', '55000000-0000-4000-8000-000000000001', 'Computer Networks', 'theory', 75, 0, null, null, now()),
  ('66000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000004a1', '45000000-0000-4000-8000-000000000001', null, 'Yoga', 'other', 75, 1, null, null, now()),
  ('66000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000004a1', '45000000-0000-4000-8000-000000000001', null, 'Archived', 'theory', 75, 2, now(), null, now()),
  ('66000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000004a1', '45000000-0000-4000-8000-000000000001', null, 'Deleted', 'theory', 75, 3, null, now(), now()),
  ('66000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000004a1', '45000000-0000-4000-8000-000000000002', null, 'Last semester', 'theory', 75, 4, null, null, now()),
  ('66000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000004b1', '45000000-0000-4000-8000-000000000004', null, 'Another student''s', 'theory', 75, 0, null, null, now()),
  ('66000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000004d1', '45000000-0000-4000-8000-000000000003', null, 'Too early', 'theory', 75, 0, null, null, now());
-- A class of each subject, and three more of a1's: a second one, an earlier one that day, and one deleted.
insert into public.timetable_slots (id, user_id, subject_id, weekday, starts_at, ends_at, room, deleted_at, client_updated_at)
select ('86000000-0000-4000-8000-0000000000' || right(id::text, 2))::uuid, user_id, id, 2, '10:00', '11:00', 'B201', null, now()
from public.subjects where id::text like '66000000-%';
insert into public.timetable_slots (id, user_id, subject_id, weekday, starts_at, ends_at, room, deleted_at, client_updated_at) values
  ('86000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000004a1', '66000000-0000-4000-8000-0000000000a1', 6, '09:05', '10:55', null, null, now()),
  ('86000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000004a1', '66000000-0000-4000-8000-0000000000a1', 2, '08:30', '09:20', 'A105', null, now()),
  ('86000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000004a1', '66000000-0000-4000-8000-0000000000a1', 3, '08:30', '09:20', 'A105', now(), now());
insert into public.personal_events (id, user_id, starts_on, ends_on, kind, title, note, deleted_at, client_updated_at) values
  ('87000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000004a1', '2027-02-10', '2027-02-11', 'holiday', 'At home', 'Private', null, now()),
  ('87000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000004a1', '2027-02-12', '2027-02-12', 'exam', 'Deleted', null, now(), now()),
  ('87000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000004b1', '2027-02-13', '2027-02-13', 'exam', 'Another student''s', null, null, now());

-- Links as the app stores them: 64 hexadecimal digits.
create function pg_temp.link(name text) returns text language sql immutable as $$
  select encode(extensions.digest(name, 'sha256'), 'hex')
$$;
grant execute on function pg_temp.link(text) to anon, authenticated;
insert into public.ical_tokens (user_id, token_hash) values
  ('00000000-0000-4000-8000-0000000004b1', pg_temp.link('b1')),
  ('00000000-0000-4000-8000-0000000004c1', pg_temp.link('c1')),
  ('00000000-0000-4000-8000-0000000004d1', pg_temp.link('d1'));

-- ---------------------------------------------------------------------------------------------
-- a1 makes a link, with their own session.
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000004a1", "role": "authenticated"}', true);
select lives_ok(
  $$ insert into public.ical_tokens (user_id, token_hash) values ('00000000-0000-4000-8000-0000000004a1', pg_temp.link('a1')) $$,
  'CAL-F-010 a student stores the hash of their own link');
select results_eq(
  $$ select user_id, created_at, last_used_at from public.ical_tokens $$,
  $$ values ('00000000-0000-4000-8000-0000000004a1'::uuid, now(), null::timestamptz) $$,
  'CAL-F-010 they see that they have one, since when, and that nothing has used it, and nobody else''s');
select throws_ok($$ select token_hash from public.ical_tokens $$, '42501', null,
  'SEC-S-023 the hash can''t be read back, not even one''s own');
select throws_ok($$ select user_id from public.ical_tokens where token_hash = pg_temp.link('a1') $$, '42501', null,
  'SEC-S-023 nor asked about');
select throws_ok(
  $$ insert into public.ical_tokens (user_id, token_hash) values ('00000000-0000-4000-8000-0000000004a1', pg_temp.link('a2'))
     on conflict (user_id) do update set token_hash = excluded.token_hash $$,
  '42501', null, 'CAL-F-010 an upsert would read it, so a new hash goes in with an update');
select throws_ok(
  $$ insert into public.ical_tokens (user_id, token_hash) values ('00000000-0000-4000-8000-0000000004a1', pg_temp.link('a2')) $$,
  '23505', null, '6.5 a student has one link');
select throws_ok(
  $$ update public.ical_tokens set token_hash = 'not-a-hash' where user_id = '00000000-0000-4000-8000-0000000004a1' $$,
  '23514', null, '6.5 only 64 hexadecimal digits are a hash');
select throws_ok(
  $$ update public.ical_tokens set created_at = '2020-01-01' where user_id = '00000000-0000-4000-8000-0000000004a1' $$,
  '42501', null, '6.7 a link''s dates are the database''s to set');
select throws_ok(
  $$ update public.ical_tokens set user_id = '00000000-0000-4000-8000-0000000004b1' where user_id = '00000000-0000-4000-8000-0000000004a1' $$,
  '42501', null, 'SEC-S-023 a link can''t be handed to another student');
select throws_ok($$ select public.ical_feed(pg_temp.link('a1')) $$, '42501', null,
  'CAL-F-010 the feed is for visitors: a signed-in session has no use for it');

-- ---------------------------------------------------------------------------------------------
-- A visitor with the hash, as the route calls it.
-- ---------------------------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select user_id from public.ical_tokens $$, '42501', null,
  '6.7 a visitor can''t read the table of links');
select is(
  public.ical_feed(pg_temp.link('a1')),
  '{
    "display_name": "Asha",
    "college": {"id": "15000000-0000-4000-8000-000000000001", "timezone": "Asia/Kolkata", "weekend_days": [6, 7]},
    "term": {"programme_id": "35000000-0000-4000-8000-000000000001", "session": "2027-01", "semester_number": 2,
             "starts_on": "2027-01-04", "ends_on": "2027-05-14"},
    "subjects": [
      {"id": "66000000-0000-4000-8000-0000000000a1", "name": "Computer Networks", "type": "theory", "course_short_name": "CN", "course_type": "theory"},
      {"id": "66000000-0000-4000-8000-0000000000a2", "name": "Yoga", "type": "other", "course_short_name": null, "course_type": null}
    ],
    "timetable_slots": [
      {"id": "86000000-0000-4000-8000-0000000000e2", "subject_id": "66000000-0000-4000-8000-0000000000a1", "weekday": 2, "starts_at": "08:30", "ends_at": "09:20", "room": "A105"},
      {"id": "86000000-0000-4000-8000-0000000000a1", "subject_id": "66000000-0000-4000-8000-0000000000a1", "weekday": 2, "starts_at": "10:00", "ends_at": "11:00", "room": "B201"},
      {"id": "86000000-0000-4000-8000-0000000000a2", "subject_id": "66000000-0000-4000-8000-0000000000a2", "weekday": 2, "starts_at": "10:00", "ends_at": "11:00", "room": "B201"},
      {"id": "86000000-0000-4000-8000-0000000000e1", "subject_id": "66000000-0000-4000-8000-0000000000a1", "weekday": 6, "starts_at": "09:05", "ends_at": "10:55", "room": null}
    ],
    "calendar_events": [
      {"id": "65000000-0000-4000-8000-000000000001", "institution_id": "15000000-0000-4000-8000-000000000001", "programme_id": null, "session": "2027-01", "semesters": null,
       "starts_on": "2027-01-04", "ends_on": "2027-01-04", "kind": "classes_start", "title": "Classes begin", "status": "published"},
      {"id": "65000000-0000-4000-8000-000000000002", "institution_id": "15000000-0000-4000-8000-000000000001", "programme_id": "35000000-0000-4000-8000-000000000001", "session": "2027-01", "semesters": [2, 4],
       "starts_on": "2027-05-03", "ends_on": "2027-05-14", "kind": "exam", "title": "End semester exams", "status": "published"}
    ],
    "personal_events": [
      {"id": "87000000-0000-4000-8000-0000000000a1", "starts_on": "2027-02-10", "ends_on": "2027-02-11", "kind": "holiday", "title": "At home"}
    ]
  }'::jsonb,
  'CAL-F-010 the feed has the student''s classes and events and their college''s: nothing archived, deleted, of another term, in draft, of another student or college, and no note');
select is(
  public.ical_feed(pg_temp.link('b1')) #> '{personal_events,0,title}',
  '"Another student''s"'::jsonb,
  'ACAD-F-001 another student''s link gives theirs');
select is(
  array[public.ical_feed(pg_temp.link('made up')), public.ical_feed(''), public.ical_feed(null), public.ical_feed(upper(pg_temp.link('a1')))],
  array_fill(null::jsonb, array[4]),
  'CAL-F-010 a hash that nobody has gives nothing at all');
select is(
  public.ical_feed(pg_temp.link('c1')),
  '{"display_name": "Charu", "college": null, "term": null, "subjects": [], "timetable_slots": [], "calendar_events": [], "personal_events": []}'::jsonb,
  'CAL-F-010 a student without a term has a feed with nothing in it');
select is(
  public.ical_feed(pg_temp.link('d1')) - 'calendar_events',
  '{"display_name": "Dev", "college": {"id": "15000000-0000-4000-8000-000000000001", "timezone": "Asia/Kolkata", "weekend_days": [6, 7]}, "term": null, "subjects": [], "timetable_slots": [], "personal_events": []}'::jsonb,
  '6.7 a term that is no longer published gives no classes');

-- ---------------------------------------------------------------------------------------------
-- "Reset link" and "Turn off".
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
select is((select last_used_at from public.ical_tokens where user_id = '00000000-0000-4000-8000-0000000004a1'), now(),
  'CAL-F-010 a feed notes when it was last read');
update public.ical_tokens set created_at = '2026-09-01T00:00:00Z' where user_id = '00000000-0000-4000-8000-0000000004a1';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000004b1", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into public.ical_tokens (user_id, token_hash) values ('00000000-0000-4000-8000-0000000004a1', pg_temp.link('stolen')) $$,
  '42501', null, 'SEC-S-023 a student can''t make a link for another');
update public.ical_tokens set token_hash = pg_temp.link('stolen') where user_id = '00000000-0000-4000-8000-0000000004a1';
delete from public.ical_tokens where user_id = '00000000-0000-4000-8000-0000000004a1';

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000004a1", "role": "authenticated"}', true);
select results_eq(
  $$ select created_at, last_used_at from public.ical_tokens $$,
  $$ values ('2026-09-01T00:00:00Z'::timestamptz, now()) $$,
  'SEC-S-023 nor replace or turn off another''s');
select lives_ok(
  $$ update public.ical_tokens set token_hash = pg_temp.link('a2') where user_id = '00000000-0000-4000-8000-0000000004a1' $$,
  'CAL-F-010 a student replaces their own link');
select results_eq(
  $$ select created_at, last_used_at from public.ical_tokens $$,
  $$ values (now(), null::timestamptz) $$,
  'CAL-F-010 the new one''s dates start again');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(public.ical_feed(pg_temp.link('a1')), null, 'CAL-F-010 the old link gives nothing from then on');
select is(public.ical_feed(pg_temp.link('stolen')), null, 'SEC-S-023 nor does the one another student tried to set');
select is(public.ical_feed(pg_temp.link('a2')) ->> 'display_name', 'Asha', 'CAL-F-010 and the new one works');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000004a1", "role": "authenticated"}', true);
select lives_ok(
  $$ delete from public.ical_tokens where user_id = '00000000-0000-4000-8000-0000000004a1' $$,
  'CAL-F-010 a student turns their link off');
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(public.ical_feed(pg_temp.link('a2')), null, 'CAL-F-010 and it gives nothing from then on');

-- ---------------------------------------------------------------------------------------------
-- Who may do what with the table, and what goes with an account.
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
select is(
  (select array_agg(who || ' ' || what order by who, what) from (
     select grantee::text as who, privilege_type || ' ' || column_name as what
     from information_schema.column_privileges where table_schema = 'public' and table_name = 'ical_tokens'
     union all
     select grantee, privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'ical_tokens') granted
   where who in ('anon', 'authenticated', 'service_role')),
  array['authenticated DELETE', 'authenticated INSERT token_hash', 'authenticated INSERT user_id',
        'authenticated SELECT created_at', 'authenticated SELECT last_used_at', 'authenticated SELECT user_id',
        'authenticated UPDATE token_hash'],
  '6.7 only signed-in students reach the table, and nobody reads the hash');
select throws_ok(
  $$ update public.ical_tokens set token_hash = pg_temp.link('b1') where user_id = '00000000-0000-4000-8000-0000000004c1' $$,
  '23505', null, '6.5 two students never share a hash');
select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-4000-8000-0000000004b1' $$,
  '6.1 an account with a link can still be deleted');
select is(public.ical_feed(pg_temp.link('b1')), null, 'CAL-F-010 and its link ends with it');

select * from finish();
rollback;
