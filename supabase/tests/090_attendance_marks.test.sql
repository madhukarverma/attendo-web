-- Stage 2 TG3: attendance_marks in sync_push and sync_pull (4.4.3 to 4.4.6, 6.4, 6.7, 6.8), with
-- the checks of decision D2 (docs/stages/stage-02-plan.md). What sync_push does for every table is
-- in 080_sync.test.sql.
--
-- Two students, a1 and b1, at colleges whose clocks are 25 hours apart, so their dates differ at
-- any hour this test runs; c1 has no college yet.
begin;
create extension if not exists pgtap with schema extensions;
-- Postgres's own UUID v5, so the ops below don't take their IDs from the function under test.
create extension if not exists "uuid-ossp" with schema extensions;
select plan(38);

insert into public.institutions (id, slug, name, short_name, country, timezone, status) values
  ('12000000-0000-4000-8000-000000000001', 'east-college', 'East College', 'EC', 'KI', 'Pacific/Kiritimati', 'active'),
  ('12000000-0000-4000-8000-000000000002', 'west-college', 'West College', 'WC', 'AS', 'Pacific/Pago_Pago', 'active');
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000002a1', 'marks.a@example.com'),
  ('00000000-0000-4000-8000-0000000002b1', 'marks.b@example.com'),
  ('00000000-0000-4000-8000-0000000002c1', 'marks.c@example.com');
update public.profiles set institution_id = '12000000-0000-4000-8000-000000000001'
where id = '00000000-0000-4000-8000-0000000002a1';
update public.profiles set institution_id = '12000000-0000-4000-8000-000000000002'
where id = '00000000-0000-4000-8000-0000000002b1';
insert into public.subjects (id, user_id, name, target_percent, color_index, archived_at, client_updated_at) values
  ('62000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000002a1', 'Data Structures', 75, 0, null, '2026-09-01T00:00:00Z'),
  ('62000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000002a1', 'Archived', 75, 1, '2026-09-10T00:00:00Z', '2026-09-10T00:00:00Z'),
  ('62000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000002b1', 'Algorithms', 75, 0, null, '2026-09-01T00:00:00Z'),
  ('62000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000002c1', 'Reading', 75, 0, null, '2026-09-01T00:00:00Z');

-- One op as a device sends it: a present mark with the ID of 4.4.3, changed by `changes`. The ops
-- are numbered, so that each has its own ID.
create sequence pg_temp.op_number;
create function pg_temp.mark(student text, subject text, day date, changes jsonb default '{}', op text default 'upsert')
returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'opId', '72000000-0000-4000-8000-' || lpad(nextval('pg_temp.op_number')::text, 12, '0'),
    'table', 'attendance_marks', 'op', op,
    'row', jsonb_build_object(
      'id', extensions.uuid_generate_v5('6f9619ff-8b86-4d11-b42d-00c04fc964ff',
        '00000000-0000-4000-8000-0000000002' || student || '|62000000-0000-4000-8000-0000000000' || subject || '|' || day),
      'user_id', '00000000-0000-4000-8000-0000000002' || student,
      'subject_id', '62000000-0000-4000-8000-0000000000' || subject,
      'date', day, 'status', 'present', 'sessions', 1, 'deleted_at', null,
      'client_updated_at', '2026-09-15T09:00:00Z') || changes)
$$;
-- One op on a subject of the student, made or deleted.
create function pg_temp.subject(student text, subject text, op text default 'upsert')
returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'opId', '72000000-0000-4000-8000-' || lpad(nextval('pg_temp.op_number')::text, 12, '0'),
    'table', 'subjects', 'op', op,
    'row', jsonb_build_object(
      'id', '62000000-0000-4000-8000-0000000000' || subject,
      'user_id', '00000000-0000-4000-8000-0000000002' || student,
      'name', 'Subject ' || subject, 'target_percent', 75, 'color_index', 2,
      'client_updated_at', '2026-09-15T09:00:00Z'))
$$;
-- The outcome of each op of a push: its status, and the code of a refusal.
create function pg_temp.outcomes(variadic ops jsonb[]) returns text[] language sql volatile as $$
  select array_agg(concat_ws(' ', e ->> 'status', e ->> 'code') order by n)
  from jsonb_array_elements(public.sync_push(to_jsonb(ops))) with ordinality as t (e, n)
$$;
-- "Today" at a college, as the server's clock has it.
create function pg_temp.today(zone text) returns date language sql stable as $$
  select (now() at time zone zone)::date
$$;
grant usage on sequence pg_temp.op_number to authenticated;
grant execute on function pg_temp.mark(text, text, date, jsonb, text), pg_temp.subject(text, text, text),
  pg_temp.outcomes(jsonb[]), pg_temp.today(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- IDs: the vectors of packages/core/src/ids.test.ts, which come from Python's uuid.uuid5.
-- ---------------------------------------------------------------------------------------------
select is(
  public.natural_key_id('0199a1b2-3c4d-7e5f-8a9b-0c1d2e3f4a5b|5b2e1c0a-9d8f-4e7d-a6c5-b4a392817f6e|2026-09-15'),
  '19055e7f-60f2-54d3-98b9-8068805fc029'::uuid,
  '4.4.3 a mark''s ID is the one the device works out');
select is(
  public.natural_key_id('0199a1b2-3c4d-7e5f-8a9b-0c1d2e3f4a5b|5b2e1c0a-9d8f-4e7d-a6c5-b4a392817f6e|2026-09-16'),
  'ca65bb1f-d167-5344-85aa-1d97e5021f38'::uuid,
  '4.4.3 and another one the next day');

-- ---------------------------------------------------------------------------------------------
-- a1 marks a day, changes it, clears it and marks it again.
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000002a1", "role": "authenticated"}', true);

select set_config('test.first', jsonb_build_array(pg_temp.mark('a1', 'a1', '2026-09-15'))::text, true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  '4.4.5 a mark on the caller''s own subject is applied');
select results_eq(
  $$ select user_id, subject_id, date, status::text, sessions::int, deleted_at is null, sync_seq is not null from public.attendance_marks $$,
  $$ values ('00000000-0000-4000-8000-0000000002a1'::uuid, '62000000-0000-4000-8000-0000000000a1'::uuid, '2026-09-15'::date, 'present'::text, 1, true, true) $$,
  '6.4 the stored mark has its student, subject, day, status and sessions');
select set_config('test.seq', (select sync_seq::text from public.attendance_marks), true);
select is(public.sync_push(current_setting('test.first')::jsonb) -> 0 ->> 'status', 'applied',
  '4.4.5 the same push again reports applied');
select is((select sync_seq from public.attendance_marks), current_setting('test.seq')::bigint,
  '4.4.5 and changes nothing');

select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"status": "absent", "sessions": 2, "client_updated_at": "2026-09-15T10:00:00Z"}'),
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"status": "cancelled", "client_updated_at": "2026-09-15T08:00:00Z"}')),
  array['applied', 'stale'],
  '4.4.5 of two edits of a day the later one wins, whichever arrives last');
select results_eq(
  $$ select status::text, sessions::int, sync_seq > current_setting('test.seq')::bigint from public.attendance_marks $$,
  $$ values ('absent'::text, 2, true) $$,
  '4.4.5 the later edit is stored, ×2 with it, under a new sync_seq');

select set_config('test.row', (select id || ' ' || created_at from public.attendance_marks), true);
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"client_updated_at": "2026-09-15T11:00:00Z"}', 'delete'),
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"client_updated_at": "2026-09-15T10:30:00Z"}')),
  array['applied', 'stale'],
  'ATT-F-010 clearing a mark is applied, and wins over an earlier edit that arrives after it');
select is((select deleted_at is not null and status = 'absent' from public.attendance_marks), true,
  '4.4.2 the cleared row stays, with deleted_at set');
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"client_updated_at": "2026-09-15T12:00:00Z"}'),
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"status": "absent", "client_updated_at": "2026-09-15T11:30:00Z"}')),
  array['applied', 'stale'],
  '4.4.3 marking the day again is applied, and wins over an earlier edit that arrives after it');
select results_eq(
  $$ select id || ' ' || created_at, status::text, sessions::int, deleted_at is null from public.attendance_marks $$,
  $$ values (current_setting('test.row'), 'present'::text, 1, true) $$,
  '4.4.3 and brings the same row back');
select is(
  pg_temp.outcomes(pg_temp.mark('a1', 'a1', '2026-09-14') #- '{row,sessions}'),
  array['applied'],
  '6.4 a mark that names no sessions is applied');
select is((select sessions::int from public.attendance_marks where date = '2026-09-14'), 1,
  '6.4 with 1 session');

-- ---------------------------------------------------------------------------------------------
-- D2: what sync_push refuses, and with which code.
-- ---------------------------------------------------------------------------------------------
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'b1', '2026-09-11'),
    pg_temp.mark('a1', 'a1', '2026-09-11', '{"id": "82000000-0000-4000-8000-000000000001"}'),
    pg_temp.mark('b1', 'b1', '2026-09-11', '{"user_id": "00000000-0000-4000-8000-0000000002a1"}'),
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"date": "2026-09-11", "client_updated_at": "2026-09-15T13:00:00Z"}'),
    pg_temp.mark('a1', 'a1', '2026-09-11')),
  array['rejected SYNC-203', 'rejected SYNC-203', 'rejected SYNC-203', 'rejected SYNC-203', 'applied'],
  'SEC-S-023 another student''s subject, a made-up ID, another student''s ID, or a stored mark moved to another day is refused; the rest of the push applies');
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"status": "cancelled", "sessions": 2}'),
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"sessions": 3}'),
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"status": "late"}'),
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"status": null}'),
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"date": null}'),
    pg_temp.mark('a1', 'a1', '2026-09-10', '{"date": "2026-09-10 BC"}')),
  array_fill('rejected SYNC-203'::text, array[6]),
  '5.1 "No class" with 2 sessions is refused, and so are 3 sessions, an unknown status, no status, no day and a day BC');
select is_empty($$ select 1 from public.attendance_marks where to_char(date, 'YYYY-MM-DD') = '2026-09-10' $$,
  '4.4.5 a refused mark leaves no row behind');
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a2', '2026-09-15'),
    pg_temp.subject('a1', 'a3'),
    pg_temp.mark('a1', 'a3', '2026-09-15'),
    pg_temp.subject('a1', 'a3', 'delete'),
    pg_temp.mark('a1', 'a3', '2026-09-14')),
  array_fill('applied'::text, array[5]),
  'ATT-302 is the app''s own rule: a mark is applied on an archived subject, one made in the same push, and one deleted since');

-- Tomorrow is the last day the server takes, by the college's own clock.
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', pg_temp.today('Pacific/Kiritimati')),
    pg_temp.mark('a1', 'a1', pg_temp.today('Pacific/Kiritimati') + 1),
    pg_temp.mark('a1', 'a1', pg_temp.today('Pacific/Kiritimati') + 2)),
  array['applied', 'applied', 'rejected ATT-301'],
  'ATT-F-012 today and tomorrow at the college are applied, the day after is refused with ATT-301');
select is(
  pg_temp.outcomes(
    pg_temp.mark('a1', 'a1', pg_temp.today('Pacific/Kiritimati') + 2, '{}', 'delete'),
    pg_temp.mark('a1', 'a1', pg_temp.today('Pacific/Kiritimati') + 3, '{"deleted_at": "2026-09-15T09:00:00Z"}')),
  array['applied', 'applied'],
  'ATT-F-012 clearing a mark is never refused for its date');
select is(
  (select count(*)::int from public.attendance_marks
   where deleted_at is null and date > pg_temp.today('Pacific/Kiritimati') + 1),
  0,
  'ATT-F-012 and no mark later than tomorrow is stored');

-- ---------------------------------------------------------------------------------------------
-- sync_pull (4.4.6), across the three synced tables.
-- ---------------------------------------------------------------------------------------------
select is(
  public.sync_push('[{"opId": "72000000-0000-4000-8000-0000000000f1", "table": "user_preferences", "op": "upsert",
    "row": {"id": "00000000-0000-4000-8000-0000000002a1", "user_id": "00000000-0000-4000-8000-0000000002a1",
            "theme": "dark", "client_updated_at": "2026-09-15T09:00:00Z"}}]') -> 0 ->> 'status',
  'applied',
  '4.4.6 setup: a1 also has preferences');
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
       union all select 'user_preferences', id, sync_seq from public.user_preferences) every_row
     order by sync_seq $$,
  '4.4.6 paging two rows at a time returns subjects, marks and preferences once each, in order');
select results_eq(
  $$ select e -> 'row' ->> 'date', e -> 'row' ->> 'status', e -> 'row' -> 'sessions', e -> 'row' ->> 'deleted_at' is null
     from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
     where e ->> 'table' = 'attendance_marks' and e -> 'row' ->> 'date' = '2026-09-15'
       and e -> 'row' ->> 'subject_id' = '62000000-0000-4000-8000-0000000000a1' $$,
  $$ values ('2026-09-15', 'present', '1'::jsonb, true) $$,
  '4.4.6 a pulled mark has the row''s own columns');
select ok(
  exists (select 1 from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
          where e ->> 'table' = 'attendance_marks' and e -> 'row' ->> 'deleted_at' is not null),
  '4.4.6 cleared marks are pulled too, so other devices clear them');

-- Nobody writes a mark directly (6.7).
select throws_ok(
  $$ insert into public.attendance_marks (id, user_id, subject_id, date, status, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000002a1', '62000000-0000-4000-8000-0000000000a1', '2026-09-09', 'present', now()) $$,
  '42501', null, '6.7 a student can''t insert a mark directly');
select throws_ok($$ update public.attendance_marks set status = 'present' $$, '42501', null,
  '6.7 a student can''t change a mark directly');
select throws_ok($$ delete from public.attendance_marks $$, '42501', null,
  '6.7 a student can''t delete a mark directly');

-- ---------------------------------------------------------------------------------------------
-- b1 and c1: their own dates, and nothing of a1's.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000002b1", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.attendance_marks)
    + (select count(*)::int from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e where e ->> 'table' = 'attendance_marks'),
  0,
  '6.7 another student sees none of a1''s marks, by query or by pull');
select is(
  pg_temp.outcomes(
    pg_temp.mark('b1', 'b1', pg_temp.today('Pacific/Pago_Pago') + 1),
    pg_temp.mark('b1', 'b1', pg_temp.today('Pacific/Kiritimati') + 1),
    pg_temp.mark('a1', 'a1', '2026-09-15', '{"user_id": "00000000-0000-4000-8000-0000000002b1", "client_updated_at": "2026-09-16T09:00:00Z"}', 'delete')),
  array['applied', 'rejected ATT-301', 'rejected SYNC-203'],
  'ACAD-F-001 "tomorrow" is the student''s own college''s; clearing another student''s mark is refused');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000002c1", "role": "authenticated"}', true);
select is(
  pg_temp.outcomes(
    pg_temp.mark('c1', 'c1', pg_temp.today('UTC') + 1),
    pg_temp.mark('c1', 'c1', pg_temp.today('UTC') + 2)),
  array['applied', 'rejected ATT-301'],
  'ATT-F-012 without a college the date is UTC''s');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select * from public.attendance_marks $$, '42501', null,
  '6.7 anonymous callers can''t read marks');

-- ---------------------------------------------------------------------------------------------
-- The table itself, and what goes with an account.
-- ---------------------------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
select is_empty(
  $$ select grantee || ' ' || privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'attendance_marks'
       and grantee in ('anon', 'authenticated', 'service_role')
       and (grantee, privilege_type) <> ('authenticated', 'SELECT') $$,
  '6.7 no role writes marks, and only signed-in students read them');
select throws_ok(
  $$ insert into public.attendance_marks (id, user_id, subject_id, date, status, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000002a1', '62000000-0000-4000-8000-0000000000a1', '2026-09-15', 'absent', now()) $$,
  '23505', null, '6.8 a day holds one live mark per student and subject');
select throws_ok(
  $$ insert into public.attendance_marks (id, user_id, subject_id, date, status, sessions, client_updated_at)
     values (gen_random_uuid(), '00000000-0000-4000-8000-0000000002a1', '62000000-0000-4000-8000-0000000000a1', '2026-09-09', 'cancelled', 2, now()) $$,
  '23514', null, '5.1 the table itself refuses "No class" with 2 sessions');
select throws_ok(
  $$ delete from public.subjects where id = '62000000-0000-4000-8000-0000000000a1' $$,
  '23503', null, '4.4.5 a subject with marks can''t be removed outside sync_push');
select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-4000-8000-0000000002a1' $$,
  '6.1 an account with subjects and marks can still be deleted');
select is(
  (select count(*)::int from public.attendance_marks where user_id = '00000000-0000-4000-8000-0000000002a1')
    + (select count(*)::int from public.subjects where user_id = '00000000-0000-4000-8000-0000000002a1')
    + (select count(*)::int from public.sync_applied_ops where user_id = '00000000-0000-4000-8000-0000000002a1')
    + (select count(*)::int from public.user_preferences where user_id = '00000000-0000-4000-8000-0000000002a1'),
  0,
  '6.1 and everything it owns goes with it');

select * from finish();
rollback;
