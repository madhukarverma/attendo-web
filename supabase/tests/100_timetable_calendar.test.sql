-- Stage 3 TG4: timetable_slots and personal_events in sync_push and sync_pull (4.4.2 to 4.4.6, 6.4,
-- 6.7, 6.8), and the checks on home_layout's fields (6.6, HOME-F-002). What sync_push does for every
-- table is in 080_sync.test.sql; the calendar link is in 110_ical_feed.test.sql.
--
-- Two students, a1 and b1, each with subjects of their own.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000003a1', 'week.a@example.com'),
  ('00000000-0000-4000-8000-0000000003b1', 'week.b@example.com');
insert into public.subjects (id, user_id, name, target_percent, color_index, archived_at, deleted_at, client_updated_at) values
  ('64000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000003a1', 'Data Structures', 75, 0, null, null, '2026-09-01T00:00:00Z'),
  ('64000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000003a1', 'Networks', 75, 1, null, null, '2026-09-01T00:00:00Z'),
  ('64000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-0000000003a1', 'Archived', 75, 2, '2026-09-10T00:00:00Z', null, '2026-09-10T00:00:00Z'),
  ('64000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000003a1', 'Deleted', 75, 3, null, '2026-09-10T00:00:00Z', '2026-09-10T00:00:00Z'),
  ('64000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000003b1', 'Algorithms', 75, 0, null, null, '2026-09-01T00:00:00Z');

-- One op as a device sends it, on the row `id` of `student`, with its own number as the op ID.
create sequence pg_temp.op_number;
create function pg_temp.op(tbl text, student text, id text, columns jsonb, op text)
returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'opId', '74000000-0000-4000-8000-' || lpad(nextval('pg_temp.op_number')::text, 12, '0'),
    'table', tbl, 'op', op,
    'row', jsonb_build_object(
      'id', '84000000-0000-4000-8000-0000000000' || id,
      'user_id', '00000000-0000-4000-8000-0000000003' || student,
      'deleted_at', null, 'client_updated_at', '2026-09-15T09:00:00Z') || columns)
$$;
-- A class of a1's first subject on Monday, and an exam of three days, changed by `changes`.
create function pg_temp.slot(id text, changes jsonb default '{}', op text default 'upsert', student text default 'a1')
returns jsonb language sql volatile as $$
  select pg_temp.op('timetable_slots', student, id, '{"subject_id": "64000000-0000-4000-8000-0000000000a1",
    "weekday": 1, "starts_at": "09:00", "ends_at": "10:00", "room": "B201"}'::jsonb || changes, op)
$$;
create function pg_temp.event(id text, changes jsonb default '{}', op text default 'upsert', student text default 'a1')
returns jsonb language sql volatile as $$
  select pg_temp.op('personal_events', student, id, '{"starts_on": "2026-10-05", "ends_on": "2026-10-07",
    "kind": "exam", "title": "Retest", "note": "Units 1 and 2"}'::jsonb || changes, op)
$$;
-- The outcome of each op of a push: its status, and the code of a refusal.
create function pg_temp.outcomes(variadic ops jsonb[]) returns text[] language sql volatile as $$
  select array_agg(concat_ws(' ', e ->> 'status', e ->> 'code') order by n)
  from jsonb_array_elements(public.sync_push(to_jsonb(ops))) with ordinality as t (e, n)
$$;
-- What is stored of a class and of an event, in one line each.
create function pg_temp.stored_slot(row_id text) returns text language sql stable as $$
  select concat_ws(' ', right(subject_id::text, 2), weekday, starts_at, ends_at, room, case when deleted_at is null then 'live' else 'deleted' end)
  from public.timetable_slots where id = ('84000000-0000-4000-8000-0000000000' || row_id)::uuid
$$;
create function pg_temp.stored_event(row_id text) returns text language sql stable as $$
  select concat_ws(' ', starts_on, ends_on, kind, title, '(' || note || ')', case when deleted_at is null then 'live' else 'deleted' end)
  from public.personal_events where id = ('84000000-0000-4000-8000-0000000000' || row_id)::uuid
$$;
grant usage on sequence pg_temp.op_number to authenticated;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000003a1", "role": "authenticated"}', true);

-- ---------------------------------------------------------------------------------------------
-- timetable_slots: a class is added, sent again, moved, deleted and brought back.
-- ---------------------------------------------------------------------------------------------
select set_config('test.first', jsonb_build_array(pg_temp.slot('01'))::text, true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  'TT-F-001 a class of the caller''s own subject is applied');
select is(pg_temp.stored_slot('01'), 'a1 1 09:00:00 10:00:00 B201 live',
  '6.4 the stored class has its subject, weekday, times and room');
select set_config('test.seq', (select sync_seq::text from public.timetable_slots), true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  '4.4.5 the same push again reports applied');
select is((select sync_seq from public.timetable_slots), current_setting('test.seq')::bigint,
  '4.4.5 and changes nothing');
select is(
  pg_temp.outcomes(
    pg_temp.slot('01', '{"subject_id": "64000000-0000-4000-8000-0000000000a2", "weekday": 6, "starts_at": "14:00", "ends_at": "16:30", "room": null, "client_updated_at": "2026-09-15T10:00:00Z"}'),
    pg_temp.slot('01', '{"room": "A105", "client_updated_at": "2026-09-15T09:30:00Z"}')),
  array['applied', 'stale'],
  '4.4.5 of two edits of a class the later one wins, whichever arrives last');
select is(pg_temp.stored_slot('01'), 'a2 6 14:00:00 16:30:00 live',
  'TT-F-001 a class can move to a Saturday and to another subject, and lose its room');
select ok((select sync_seq > current_setting('test.seq')::bigint from public.timetable_slots),
  '4.4.2 under a new sync_seq');
select is(
  pg_temp.outcomes(pg_temp.op('timetable_slots', 'a1', '01', '{"room": "LHC 3", "client_updated_at": "2026-09-15T10:30:00Z"}', 'upsert')),
  array['applied'],
  '4.4.5 a row that names only its room is applied');
select is(pg_temp.stored_slot('01'), 'a2 6 14:00:00 16:30:00 LHC 3 live',
  '4.4.5 and keeps the rest');
select is(
  pg_temp.outcomes(
    pg_temp.slot('01', '{"client_updated_at": "2026-09-15T11:00:00Z"}', 'delete'),
    pg_temp.slot('01', '{"client_updated_at": "2026-09-15T10:45:00Z"}'),
    pg_temp.slot('02', '{}', 'delete')),
  array['applied', 'stale', 'applied'],
  '4.4.5 a delete is applied, wins over an earlier edit, and is fine for a class the server never had');
select is((select array_agg(pg_temp.stored_slot(right(id::text, 2))) from public.timetable_slots),
  array['a2 6 14:00:00 16:30:00 LHC 3 deleted'],
  '4.4.2 the deleted class stays, with deleted_at set, and no other is made');
select is(pg_temp.outcomes(pg_temp.slot('01', '{"client_updated_at": "2026-09-15T12:00:00Z"}')), array['applied'],
  '4.4.3 a later upsert is applied');
select is(pg_temp.stored_slot('01'), 'a1 1 09:00:00 10:00:00 B201 live',
  '4.4.3 and brings the class back');
select is(
  pg_temp.outcomes(
    pg_temp.slot('02', '{"starts_at": "09:30", "ends_at": "10:30"}'),
    pg_temp.slot('03', '{"weekday": 7, "starts_at": "00:00", "ends_at": "23:59", "room": "\ud83c\udfeb"}'),
    pg_temp.slot('04', jsonb_build_object('room', repeat('x', 30))),
    pg_temp.slot('05', '{"subject_id": "64000000-0000-4000-8000-0000000000a3"}'),
    pg_temp.slot('06', '{"subject_id": "64000000-0000-4000-8000-0000000000a4"}')),
  array_fill('applied'::text, array[5]),
  '5.4 two classes at once, a whole Sunday, a room of 30 characters, and a class of an archived or deleted subject are applied');

-- ---------------------------------------------------------------------------------------------
-- What sync_push refuses of a class, and with which code.
-- ---------------------------------------------------------------------------------------------
select is(
  pg_temp.outcomes(
    pg_temp.slot('0a', '{"starts_at": "10:00", "ends_at": "09:00"}'),
    pg_temp.slot('0a', '{"starts_at": "10:00", "ends_at": "10:00"}'),
    pg_temp.op('timetable_slots', 'a1', '01', '{"starts_at": "10:30", "client_updated_at": "2026-09-15T13:00:00Z"}', 'upsert')),
  array_fill('rejected TT-401'::text, array[3]),
  'TT-401 a class that ends before it starts, or as it starts, is refused, and so is moving only its start past its end');
select is(
  pg_temp.outcomes(
    pg_temp.slot('0a', '{"weekday": 0}'),
    pg_temp.slot('0a', '{"weekday": 8}'),
    pg_temp.slot('0a', '{"weekday": null}'),
    pg_temp.slot('0a', '{"starts_at": null}'),
    pg_temp.slot('0a', '{"starts_at": "25:00"}'),
    pg_temp.slot('0a', '{"starts_at": "09:00:30"}'),
    pg_temp.slot('0a', '{"ends_at": "09:59:59.5"}'),
    pg_temp.slot('0a', '{"ends_at": "24:00"}'),
    pg_temp.slot('0a', '{"room": ""}'),
    pg_temp.slot('0a', jsonb_build_object('room', repeat('x', 31)))),
  array_fill('rejected SYNC-203'::text, array[10]),
  '6.4 a weekday outside 1 to 7, a time that is missing, unreal or not a whole minute, and a room of 0 or 31 characters are refused');
select is(
  pg_temp.outcomes(
    pg_temp.slot('0a', '{"subject_id": "64000000-0000-4000-8000-0000000000b1"}'),
    pg_temp.slot('0a', '{"subject_id": "64000000-0000-4000-8000-0000000000ff"}'),
    pg_temp.slot('0a', '{"subject_id": null}'),
    pg_temp.slot('01', '{"subject_id": "64000000-0000-4000-8000-0000000000b1", "client_updated_at": "2026-09-15T13:00:00Z"}'),
    pg_temp.slot('0a', '{}', 'upsert', 'b1'),
    pg_temp.slot('07')),
  array_fill('rejected SYNC-203'::text, array[5]) || 'applied'::text,
  'SEC-S-023 another student''s subject, a made-up one, none, a class moved to another student''s subject, or a class for another student is refused; the rest of the push applies');
select is(
  (select count(*)::int from public.timetable_slots where id = '84000000-0000-4000-8000-00000000000a') || ' ' || pg_temp.stored_slot('01'),
  '0 a1 1 09:00:00 10:00:00 B201 live',
  '4.4.5 a refused change leaves no row behind, and the stored one as it was');

-- ---------------------------------------------------------------------------------------------
-- personal_events: an event is added, sent again, changed, deleted and brought back.
-- ---------------------------------------------------------------------------------------------
select set_config('test.first', jsonb_build_array(pg_temp.event('01'))::text, true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  'CAL-F-002 an exam of the student''s own is applied');
select is(pg_temp.stored_event('01'), '2026-10-05 2026-10-07 exam Retest (Units 1 and 2) live',
  '6.4 the stored event has its days, kind, title and note');
select set_config('test.seq', (select sync_seq::text from public.personal_events), true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  '4.4.5 the same push again reports applied');
select is((select sync_seq from public.personal_events), current_setting('test.seq')::bigint,
  '4.4.5 and changes nothing');
select is(
  pg_temp.outcomes(
    pg_temp.event('01', '{"starts_on": "2026-10-31", "ends_on": "2026-11-01", "kind": "holiday", "title": "Home", "note": null, "client_updated_at": "2026-09-15T10:00:00Z"}'),
    pg_temp.event('01', '{"title": "Older", "client_updated_at": "2026-09-15T09:30:00Z"}'),
    pg_temp.op('personal_events', 'a1', '01', '{"title": "At home", "client_updated_at": "2026-09-15T10:30:00Z"}', 'upsert')),
  array['applied', 'stale', 'applied'],
  '4.4.5 of two edits of an event the later one wins, whichever arrives last, and a row may name only its title');
select is(pg_temp.stored_event('01'), '2026-10-31 2026-11-01 holiday At home live',
  'CAL-F-002 every part of an event can change, its note can go, and what a row leaves out stays');
select is(
  pg_temp.outcomes(
    pg_temp.event('01', '{"client_updated_at": "2026-09-15T11:00:00Z"}', 'delete'),
    pg_temp.event('01', '{"client_updated_at": "2026-09-15T10:45:00Z"}'),
    pg_temp.event('02', '{}', 'delete')),
  array['applied', 'stale', 'applied'],
  '4.4.5 a delete is applied, wins over an earlier edit, and is fine for an event the server never had');
select is((select array_agg(pg_temp.stored_event(right(id::text, 2))) from public.personal_events),
  array['2026-10-31 2026-11-01 holiday At home deleted'],
  '4.4.2 the deleted event stays, with deleted_at set, and no other is made');
select is(pg_temp.outcomes(pg_temp.event('01', '{"client_updated_at": "2026-09-15T12:00:00Z"}')), array['applied'],
  '4.4.3 a later upsert is applied');
select is(pg_temp.stored_event('01'), '2026-10-05 2026-10-07 exam Retest (Units 1 and 2) live',
  '4.4.3 and brings the event back');
select is(
  pg_temp.outcomes(
    pg_temp.event('02', '{"starts_on": "2026-10-05", "ends_on": "2026-10-05", "kind": "deadline"}'),
    pg_temp.event('03', jsonb_build_object('starts_on', '2000-01-01', 'ends_on', '2099-12-31', 'kind', 'event',
      'title', repeat('𝔸', 120), 'note', repeat('𝔸', 500)))),
  array['applied', 'applied'],
  '6.4 an event of one day, and one at the limits of its columns, counted in characters, are applied');

-- ---------------------------------------------------------------------------------------------
-- What sync_push refuses of an event, and with which code.
-- ---------------------------------------------------------------------------------------------
select is(
  pg_temp.outcomes(
    pg_temp.event('0a', '{"ends_on": "2026-10-04"}'),
    pg_temp.op('personal_events', 'a1', '01', '{"starts_on": "2026-10-08", "client_updated_at": "2026-09-15T13:00:00Z"}', 'upsert')),
  array['rejected CAL-411', 'rejected CAL-411'],
  'CAL-411 an event that ends before it starts is refused, and so is moving only its start past its end');
select is(
  pg_temp.outcomes(
    pg_temp.event('0a', '{"kind": "classes_start"}'),
    pg_temp.event('0a', '{"kind": "classes_end"}'),
    pg_temp.event('0a', '{"kind": "party"}'),
    pg_temp.event('0a', '{"kind": null}'),
    pg_temp.event('0a', '{"title": "   "}'),
    pg_temp.event('0a', '{"title": null}'),
    pg_temp.event('0a', jsonb_build_object('title', repeat('x', 121))),
    pg_temp.event('0a', '{"note": ""}'),
    pg_temp.event('0a', jsonb_build_object('note', repeat('x', 501)))),
  array_fill('rejected SYNC-203'::text, array[9]),
  '6.4 a kind that is the college''s, unknown or missing, a title that is blank, missing or of 121 characters, and a note of 0 or 501 are refused');
select is(
  pg_temp.outcomes(
    pg_temp.event('0a', '{"starts_on": "1999-12-31"}'),
    pg_temp.event('0a', '{"starts_on": "2026-10-05 BC"}'),
    pg_temp.event('0a', '{"starts_on": "-infinity"}'),
    pg_temp.event('0a', '{"starts_on": null}'),
    pg_temp.event('0a', '{"ends_on": "2100-01-01"}'),
    pg_temp.event('0a', '{"ends_on": "infinity"}'),
    pg_temp.event('0a', '{"ends_on": null}'),
    pg_temp.event('0a', '{"ends_on": "2026-11-31"}')),
  array_fill('rejected SYNC-203'::text, array[8]),
  '6.4 a day before 2000 or after 2099, a missing one and one that does not exist are refused');
select is(
  (select count(*)::int from public.personal_events where id = '84000000-0000-4000-8000-00000000000a') || ' ' || pg_temp.stored_event('01'),
  '0 2026-10-05 2026-10-07 exam Retest (Units 1 and 2) live',
  '4.4.5 a refused change leaves no row behind, and the stored one as it was');

-- ---------------------------------------------------------------------------------------------
-- home_layout's fields (6.6), as homeLayoutSchema in packages/db has them.
-- ---------------------------------------------------------------------------------------------
create function pg_temp.layout(layout jsonb, second int) returns jsonb language sql volatile as $$
  select jsonb_set(
    pg_temp.op('user_preferences', 'a1', '00', jsonb_build_object('home_layout', layout,
      'client_updated_at', '2026-09-15T09:00:00Z'::timestamptz + make_interval(secs => second)), 'upsert'),
    '{row,id}', '"00000000-0000-4000-8000-0000000003a1"')
$$;
select is(
  pg_temp.outcomes(
    pg_temp.layout('{"order": ["exams", "attendance", "next_class", "focus", "checklist", "board", "reminders"], "hidden": ["focus", "board"]}', 1),
    pg_temp.layout('{"order": [], "hidden": []}', 2),
    pg_temp.layout('{"order": ["next_class", "attendance"], "hidden": ["exams"]}', 3)),
  array_fill('applied'::text, array[3]),
  'HOME-F-002 the cards in another order, some of them, none, and some hidden are applied');
select is(
  pg_temp.outcomes(
    pg_temp.layout('{"order": ["weather"], "hidden": []}', 9),
    pg_temp.layout('{"order": ["focus", "focus"], "hidden": []}', 9),
    pg_temp.layout('{"order": [], "hidden": ["focus", "board", "focus"]}', 9),
    pg_temp.layout('{"order": ["focus"]}', 9),
    pg_temp.layout('{"order": ["focus"], "hidden": null}', 9),
    pg_temp.layout('{"order": ["focus"], "hidden": [], "size": "large"}', 9),
    pg_temp.layout('{"order": "focus", "hidden": []}', 9),
    pg_temp.layout('{"order": [["focus"]], "hidden": []}', 9),
    pg_temp.layout('{"order": {"focus": true}, "hidden": []}', 9),
    pg_temp.layout('["order", "hidden"]', 9),
    pg_temp.layout('"order"', 9)),
  array_fill('rejected SYNC-203'::text, array[11]),
  'SEC-S-007 an unknown card, one named twice, a list that is missing or no list, a field more, and anything but an object are refused');
select is(
  (select home_layout from public.user_preferences),
  '{"order": ["next_class", "attendance"], "hidden": ["exams"]}'::jsonb,
  'HOME-F-002 and the last good layout stays');

-- ---------------------------------------------------------------------------------------------
-- sync_pull (4.4.6), across the five synced tables.
-- ---------------------------------------------------------------------------------------------
-- A mark, so that every synced table has a row.
reset role;
insert into public.attendance_marks (id, user_id, subject_id, date, status, client_updated_at) values
  ('84000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000003a1', '64000000-0000-4000-8000-0000000000a1', '2026-09-15', 'present', '2026-09-15T09:00:00Z');
set local role authenticated;
select results_eq(
  $$ with recursive pages (page) as (
       select public.sync_pull(0, 2)
       union all
       select public.sync_pull((page ->> 'max_seq')::bigint, 2) from pages where jsonb_array_length(page -> 'rows') = 2
     )
     select e ->> 'table', e -> 'row' ->> 'id' from pages, jsonb_array_elements(page -> 'rows') e $$,
  $$ select tbl, id::text from (
       select 'subjects' as tbl, id, sync_seq from public.subjects
       union all select 'attendance_marks', id, sync_seq from public.attendance_marks
       union all select 'timetable_slots', id, sync_seq from public.timetable_slots
       union all select 'personal_events', id, sync_seq from public.personal_events
       union all select 'user_preferences', id, sync_seq from public.user_preferences) every_row
     order by sync_seq $$,
  '4.4.6 paging two rows at a time returns the rows of all five tables once each, in order');

select results_eq(
  $$ select (e -> 'row') - array['updated_at', 'created_at', 'sync_seq'] from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
     where e -> 'row' ->> 'id' = '84000000-0000-4000-8000-000000000001' order by e ->> 'table' $$,
  $$ values
    ('{"id": "84000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000003a1", "starts_on": "2026-10-05", "ends_on": "2026-10-07",
       "kind": "exam", "title": "Retest", "note": "Units 1 and 2", "client_updated_at": "2026-09-15T12:00:00+00:00", "deleted_at": null}'::jsonb),
    ('{"id": "84000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000003a1", "subject_id": "64000000-0000-4000-8000-0000000000a1",
       "weekday": 1, "starts_at": "09:00", "ends_at": "10:00", "room": "B201", "client_updated_at": "2026-09-15T12:00:00+00:00", "deleted_at": null}') $$,
  '4.4.6 a pulled event and a pulled class have the row''s own columns, a class its times as HH:MM');
select is(
  pg_temp.outcomes(
    pg_temp.slot('07', '{"client_updated_at": "2026-09-15T13:00:00Z"}', 'delete'),
    pg_temp.event('02', '{"client_updated_at": "2026-09-15T13:00:00Z"}', 'delete')),
  array['applied', 'applied'],
  '4.4.6 setup: a class and an event are deleted');
select results_eq(
  $$ select e ->> 'table' from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
     where e -> 'row' ->> 'deleted_at' is not null and e ->> 'table' <> 'subjects' order by 1 $$,
  $$ values ('personal_events'), ('timetable_slots') $$,
  '4.4.6 deleted ones are pulled too, so other devices drop them');

-- Nobody writes a row directly (6.7).
select throws_ok(
  $$ insert into public.timetable_slots (id, user_id, subject_id, weekday, starts_at, ends_at, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000003a1', '64000000-0000-4000-8000-0000000000a1', 1, '09:00', '10:00', now()) $$,
  '42501', null, '6.7 a student can''t insert a class directly');
select throws_ok($$ update public.timetable_slots set room = 'A1' $$, '42501', null,
  '6.7 a student can''t change a class directly');
select throws_ok($$ delete from public.timetable_slots $$, '42501', null,
  '6.7 a student can''t delete a class directly');
select throws_ok(
  $$ insert into public.personal_events (id, user_id, starts_on, ends_on, kind, title, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000003a1', '2026-10-05', '2026-10-05', 'exam', 'Quiz', now()) $$,
  '42501', null, '6.7 a student can''t insert an event directly');
select throws_ok($$ update public.personal_events set title = 'Quiz' $$, '42501', null,
  '6.7 a student can''t change an event directly');
select throws_ok($$ delete from public.personal_events $$, '42501', null,
  '6.7 a student can''t delete an event directly');

-- ---------------------------------------------------------------------------------------------
-- b1 and a visitor: nothing of a1's.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000003b1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.timetable_slots) + (select count(*)::int from public.personal_events)
    + (select count(*)::int from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e where e ->> 'table' <> 'subjects'),
  0,
  '6.7 another student sees none of a1''s classes or events, by query or by pull');
select is(
  pg_temp.outcomes(
    pg_temp.slot('01', '{"subject_id": "64000000-0000-4000-8000-0000000000b1", "client_updated_at": "2026-09-16T09:00:00Z"}', 'upsert', 'b1'),
    pg_temp.slot('01', '{"client_updated_at": "2026-09-16T09:00:00Z"}', 'delete', 'b1'),
    pg_temp.event('01', '{"client_updated_at": "2026-09-16T09:00:00Z"}', 'upsert', 'b1'),
    pg_temp.event('01', '{"client_updated_at": "2026-09-16T09:00:00Z"}', 'delete', 'b1'),
    pg_temp.event('0a', '{}', 'upsert', 'a1')),
  array_fill('rejected SYNC-203'::text, array[5]),
  'SEC-S-023 another student can''t take over or delete a1''s class or event by its ID, or make one for a1');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select * from public.timetable_slots $$, '42501', null,
  '6.7 a visitor can''t read classes');
select throws_ok($$ select * from public.personal_events $$, '42501', null,
  '6.7 a visitor can''t read events');

-- ---------------------------------------------------------------------------------------------
-- The tables themselves, and what goes with an account.
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
select is_empty(
  $$ select table_name || ' ' || grantee || ' ' || privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and table_name in ('timetable_slots', 'personal_events')
       and grantee in ('anon', 'authenticated', 'service_role')
       and (grantee, privilege_type) <> ('authenticated', 'SELECT') $$,
  '6.7 no role writes classes or events, and only signed-in students read them');
select throws_ok(
  $$ insert into public.timetable_slots (id, user_id, subject_id, weekday, starts_at, ends_at, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000003a1', '64000000-0000-4000-8000-0000000000a1', 1, '10:00', '10:00', now()) $$,
  '23514', null, 'TT-401 the table itself refuses a class that ends as it starts');
select throws_ok(
  $$ insert into public.personal_events (id, user_id, starts_on, ends_on, kind, title, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000003a1', '2026-10-05', '2026-10-04', 'exam', 'Quiz', now()) $$,
  '23514', null, 'CAL-411 the table itself refuses an event that ends before it starts');
select throws_ok(
  $$ delete from public.subjects where id = '64000000-0000-4000-8000-0000000000a3' $$,
  '23503', null, '4.4.5 a subject with classes can''t be removed outside sync_push');
select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-4000-8000-0000000003a1' $$,
  '6.1 an account with subjects, classes and events can still be deleted');
select is(
  (select count(*)::int from public.timetable_slots) + (select count(*)::int from public.personal_events)
    + (select count(*)::int from public.subjects where user_id = '00000000-0000-4000-8000-0000000003a1'),
  0,
  '6.1 and everything it owns goes with it');

select * from finish();
rollback;
