-- Stage 1 TG5: the synced tables subjects and user_preferences, sync_push and sync_pull (4.4.5,
-- 4.4.6, 4.4.10), complete_onboarding (ONB-F-005, D4) and purge_sync_applied_ops (PRV-P-007).
-- Users: a1 and b1 study programme P, c1 is a newcomer with no programme, d1 is mid-onboarding
-- in P's published term, e1 is a super admin. Programme Q's term and course stand in for other
-- people's IDs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(79);

insert into public.institutions (id, slug, name, short_name, country, timezone, status) values
  ('11000000-0000-4000-8000-000000000001', 'sync-college', 'Sync College', 'SC', 'IN', 'Asia/Kolkata', 'active');
insert into public.programmes (id, institution_id, code, name, duration_semesters) values
  ('31000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'P', 'Programme P', 6),
  ('31000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000001', 'Q', 'Programme Q', 4);
insert into public.terms (id, programme_id, name, semester_number, session, starts_on, ends_on, status) values
  ('41000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', 'P published', 1, '2026-07', '2026-08-13', '2026-12-17', 'published'),
  ('41000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000001', 'P draft', 2, '2027-01', '2027-01-04', '2027-05-14', 'draft'),
  ('41000000-0000-4000-8000-000000000003', '31000000-0000-4000-8000-000000000002', 'Q published', 1, '2026-07', '2026-08-01', '2026-12-01', 'published');
insert into public.courses (id, programme_id, code, name, short_name, type, semester_number, lecture_hours, credits) values
  ('51000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', 'P101', 'Course P', 'CrsP', 'theory', 1, 45, 3),
  ('51000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000002', 'Q101', 'Course Q', 'CrsQ', 'theory', 1, 45, 3);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000001a1', 'sync.a@example.com'),
  ('00000000-0000-4000-8000-0000000001b1', 'sync.b@example.com'),
  ('00000000-0000-4000-8000-0000000001c1', 'sync.c@example.com'),
  ('00000000-0000-4000-8000-0000000001d1', 'sync.d@example.com'),
  ('00000000-0000-4000-8000-0000000001e1', 'sync.admin@example.com');
insert into public.platform_roles (user_id, role) values ('00000000-0000-4000-8000-0000000001e1', 'super_admin');
update public.profiles
set institution_id = '11000000-0000-4000-8000-000000000001',
    programme_id = '31000000-0000-4000-8000-000000000001',
    current_term_id = '41000000-0000-4000-8000-000000000001'
where id in ('00000000-0000-4000-8000-0000000001a1', '00000000-0000-4000-8000-0000000001b1',
             '00000000-0000-4000-8000-0000000001d1');

-- ---------------------------------------------------------------------------------------------
-- b1 saves a subject first, so a1 can try to reach it.
-- ---------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001b1", "role": "authenticated"}', true);
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-0000000000b1", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000002", "user_id": "00000000-0000-4000-8000-0000000001b1",
            "name": "Algorithms", "target_percent": 75, "color_index": 1, "client_updated_at": "2026-12-01T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-0000000000b1", "status": "applied"}]'::jsonb,
  '4.4.5 a custom subject without links is applied');

-- ---------------------------------------------------------------------------------------------
-- a1: apply, replay, last writer wins, partial rows.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001a1", "role": "authenticated"}', true);
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000001", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "term_id": "41000000-0000-4000-8000-000000000001", "course_id": "51000000-0000-4000-8000-000000000001",
            "name": "Data Structures", "code": "P101", "type": "theory", "target_percent": 75,
            "lecture_hours": 45, "credits": 3, "color_index": 0, "client_updated_at": "2026-12-01T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-000000000001", "status": "applied"}]'::jsonb,
  '4.4.5 an upsert of the caller''s own subject in their programme is applied');
select results_eq(
  $$ select user_id, name, type, sync_seq is not null, updated_at is not null, deleted_at is null
     from public.subjects where id = '61000000-0000-4000-8000-000000000001' $$,
  $$ values ('00000000-0000-4000-8000-0000000001a1'::uuid, 'Data Structures'::text, 'theory'::text, true, true, true) $$,
  '4.4.2 the stored row has its owner, a sync_seq and updated_at from the server');
select set_config('test.seq1', (select sync_seq::text from public.subjects where id = '61000000-0000-4000-8000-000000000001'), true);

select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000001", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "name": "Replayed", "client_updated_at": "2026-12-05T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '4.4.5 a replayed op ID reports applied');
select results_eq(
  $$ select name, sync_seq from public.subjects where id = '61000000-0000-4000-8000-000000000001' $$,
  $$ select 'Data Structures'::text, current_setting('test.seq1')::bigint $$,
  '4.4.5 and changes nothing: push is idempotent');

select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000002", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "name": "DSA", "client_updated_at": "2026-12-02T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '4.4.5 a newer change is applied (last writer wins)');
select results_eq(
  $$ select name, code, credits, sync_seq > current_setting('test.seq1')::bigint
     from public.subjects where id = '61000000-0000-4000-8000-000000000001' $$,
  $$ values ('DSA'::text, 'P101'::text, 3.0::numeric, true) $$,
  '4.4.5 a partial row changes only what it names, and the row gets a new sync_seq');

select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000003", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "name": "Old", "client_updated_at": "2026-11-30T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-000000000003", "status": "stale"}]'::jsonb,
  '4.4.5 an older change is reported stale, not as an error');
select is((select name from public.subjects where id = '61000000-0000-4000-8000-000000000001'), 'DSA',
  '4.4.5 a stale change leaves the stored row as it was');

-- ---------------------------------------------------------------------------------------------
-- The future-clock clamp, on a subject of its own.
-- ---------------------------------------------------------------------------------------------
select is(
  public.sync_push(jsonb_build_array(jsonb_build_object('opId', '71000000-0000-4000-8000-000000000004',
    'table', 'subjects', 'op', 'upsert', 'row', jsonb_build_object(
      'id', '61000000-0000-4000-8000-000000000004', 'user_id', '00000000-0000-4000-8000-0000000001a1',
      'name', 'Ahead', 'target_percent', 75, 'color_index', 2, 'client_updated_at', now() + interval '1 day')))) -> 0 ->> 'status',
  'applied',
  '4.4.5 a change from a clock a day ahead is applied');
select is((select client_updated_at from public.subjects where id = '61000000-0000-4000-8000-000000000004'), now(),
  '4.4.5 with client_updated_at clamped to now(), so a wrong clock can''t win every conflict');
select is(
  public.sync_push(jsonb_build_array(jsonb_build_object('opId', '71000000-0000-4000-8000-000000000005',
    'table', 'subjects', 'op', 'upsert', 'row', jsonb_build_object(
      'id', '61000000-0000-4000-8000-000000000004', 'user_id', '00000000-0000-4000-8000-0000000001a1',
      'client_updated_at', now() + interval '2 minutes')))) -> 0 ->> 'status',
  'applied',
  '4.4.5 a change up to 5 minutes ahead is applied');
select is((select client_updated_at from public.subjects where id = '61000000-0000-4000-8000-000000000004'),
  now() + interval '2 minutes',
  '4.4.5 and keeps its own client_updated_at');

-- ---------------------------------------------------------------------------------------------
-- Other users' rows and IDs (SYNC-203, SEC-S-023).
-- ---------------------------------------------------------------------------------------------
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000006", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000005", "user_id": "00000000-0000-4000-8000-0000000001b1",
            "name": "Planted", "target_percent": 75, "color_index": 0, "client_updated_at": "2026-12-01T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-000000000006", "status": "rejected", "code": "SYNC-203"}]'::jsonb,
  'SEC-S-023 a row whose user_id is another user is rejected with SYNC-203');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000007", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000002", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "name": "Taken over", "client_updated_at": "2026-12-09T10:00:00Z"}},
   {"opId": "71000000-0000-4000-8000-000000000008", "table": "subjects", "op": "delete",
    "row": {"id": "61000000-0000-4000-8000-000000000002", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "client_updated_at": "2026-12-09T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-000000000007", "status": "rejected", "code": "SYNC-203"},
    {"opId": "71000000-0000-4000-8000-000000000008", "status": "rejected", "code": "SYNC-203"}]'::jsonb,
  'SEC-S-023 an upsert or delete of another user''s row ID is rejected');
select is(
  (select jsonb_agg(e ->> 'status') from jsonb_array_elements(public.sync_push($$[
    {"opId": "71000000-0000-4000-8000-000000000009", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000006", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "term_id": "41000000-0000-4000-8000-000000000003", "name": "Q term", "target_percent": 75, "color_index": 0,
             "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-00000000000a", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000006", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "course_id": "51000000-0000-4000-8000-000000000002", "name": "Q course", "target_percent": 75, "color_index": 0,
             "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-00000000000b", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000006", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "term_id": "41000000-0000-4000-8000-000000000002", "name": "Draft term", "target_percent": 75, "color_index": 0,
             "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-00000000000c", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000007", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "term_id": "41000000-0000-4000-8000-000000000001", "name": "Lab", "type": "lab", "target_percent": 75, "color_index": 3,
             "client_updated_at": "2026-12-01T10:00:00Z"}}]$$)) e),
  '["rejected", "rejected", "rejected", "applied"]'::jsonb,
  'SEC-S-023 another programme''s term or course, or a draft term, is rejected; the rest of the push applies');
select is((select count(*)::int from public.subjects where id = '61000000-0000-4000-8000-000000000006'), 0,
  'SEC-S-023 a rejected op leaves no row behind');

-- A link checked when it was saved stays valid after a programme change.
reset role;
update public.profiles set programme_id = '31000000-0000-4000-8000-000000000002'
where id = '00000000-0000-4000-8000-0000000001a1';
set local role authenticated;
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-00000000000d", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "archived_at": "2026-12-03T10:00:00Z", "client_updated_at": "2026-12-03T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  'SEC-S-023 after a programme change, an older subject can still be edited without touching its links');
reset role;
update public.profiles set programme_id = '31000000-0000-4000-8000-000000000001'
where id = '00000000-0000-4000-8000-0000000001a1';
set local role authenticated;

-- ---------------------------------------------------------------------------------------------
-- Soft deletes (4.4.2).
-- ---------------------------------------------------------------------------------------------
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-00000000000e", "table": "subjects", "op": "delete",
    "row": {"id": "61000000-0000-4000-8000-000000000007", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "client_updated_at": "2026-12-04T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '4.4.5 a delete of the caller''s subject is applied');
select results_eq(
  $$ select deleted_at is not null, client_updated_at from public.subjects where id = '61000000-0000-4000-8000-000000000007' $$,
  $$ values (true, '2026-12-04T10:00:00Z'::timestamptz) $$,
  '4.4.2 a delete is soft: the row stays, with deleted_at set');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-00000000000f", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "deleted_at": "2026-12-04T11:00:00Z", "client_updated_at": "2026-12-04T11:00:00Z"}},
   {"opId": "71000000-0000-4000-8000-000000000010", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "deleted_at": null, "archived_at": null, "client_updated_at": "2026-12-04T12:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-00000000000f", "status": "applied"},
    {"opId": "71000000-0000-4000-8000-000000000010", "status": "applied"}]'::jsonb,
  '4.4.3 an upsert can delete a row and a later one bring it back');
select results_eq(
  $$ select deleted_at is null, archived_at is null, name from public.subjects where id = '61000000-0000-4000-8000-000000000001' $$,
  $$ values (true, true, 'DSA'::text) $$,
  '4.4.3 the restored row keeps its content');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000018", "table": "subjects", "op": "delete",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "client_updated_at": "2026-12-04T09:00:00Z"}}]$$) -> 0 ->> 'status',
  'stale',
  '4.4.5 a delete older than the stored change is stale');
select is((select deleted_at from public.subjects where id = '61000000-0000-4000-8000-000000000001'), null,
  '4.4.5 and the row stays live');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000019", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "lecture_hours": 40, "client_updated_at": "2026-12-04T12:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '4.4.5 a change with the same client_updated_at as the stored one is applied (>=)');
select is((select lecture_hours from public.subjects where id = '61000000-0000-4000-8000-000000000001'), 40::smallint,
  '4.4.5 and its value is stored');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-00000000001a", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000001", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "term_id": "41000000-0000-4000-8000-000000000003", "client_updated_at": "2026-12-04T13:00:00Z"}}]$$) -> 0 ->> 'status',
  'rejected',
  'SEC-S-023 moving an existing subject to another programme''s term is rejected');
select is((select term_id from public.subjects where id = '61000000-0000-4000-8000-000000000001'),
  '41000000-0000-4000-8000-000000000001'::uuid,
  'SEC-S-023 and the subject keeps its term');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000011", "table": "subjects", "op": "delete",
    "row": {"id": "61000000-0000-4000-8000-00000000000f", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "client_updated_at": "2026-12-04T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '4.4.5 a delete of a row the server never had is applied');
select is((select count(*)::int from public.subjects where id = '61000000-0000-4000-8000-00000000000f'), 0,
  '4.4.5 and creates nothing');

-- ---------------------------------------------------------------------------------------------
-- Malformed ops and the size limit (SEC-S-018).
-- ---------------------------------------------------------------------------------------------
select is(
  (select jsonb_agg(e ->> 'status') from jsonb_array_elements(public.sync_push(jsonb_build_array(
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000012', 'table', 'profiles', 'op', 'upsert',
      'row', jsonb_build_object('id', '00000000-0000-4000-8000-0000000001a1', 'user_id', '00000000-0000-4000-8000-0000000001a1', 'client_updated_at', '2026-12-05T10:00:00Z')),
    jsonb_build_object('opId', '71000000-0000-4000-8000-00000000001b', 'table', 'subjects',
      'row', jsonb_build_object('id', '61000000-0000-4000-8000-000000000009', 'user_id', '00000000-0000-4000-8000-0000000001a1',
        'name', 'No op', 'target_percent', 75, 'color_index', 0, 'client_updated_at', '2026-12-05T10:00:00Z')),
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000013', 'table', 'subjects', 'op', 'merge',
      'row', jsonb_build_object('id', '61000000-0000-4000-8000-000000000001', 'user_id', '00000000-0000-4000-8000-0000000001a1', 'client_updated_at', '2026-12-05T10:00:00Z')),
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000014', 'table', 'subjects', 'op', 'upsert',
      'row', jsonb_build_object('id', '61000000-0000-4000-8000-000000000001', 'user_id', '00000000-0000-4000-8000-0000000001a1', 'name', 'No time')),
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000015', 'table', 'subjects', 'op', 'upsert', 'row', '"not an object"'::jsonb),
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000016', 'table', 'subjects', 'op', 'upsert',
      'row', jsonb_build_object('id', '61000000-0000-4000-8000-000000000008', 'user_id', '00000000-0000-4000-8000-0000000001a1',
        'name', repeat('x', 81), 'target_percent', 75, 'color_index', 0, 'client_updated_at', '2026-12-05T10:00:00Z')),
    jsonb_build_object('opId', '71000000-0000-4000-8000-000000000017', 'table', 'subjects', 'op', 'upsert',
      'row', jsonb_build_object('id', '61000000-0000-4000-8000-000000000008', 'user_id', '00000000-0000-4000-8000-0000000001a1',
        'name', 'Bad colour', 'target_percent', 75, 'color_index', 8, 'client_updated_at', '2026-12-05T10:00:00Z'))
  ))) e),
  '["rejected", "rejected", "rejected", "rejected", "rejected", "rejected", "rejected"]'::jsonb,
  '4.4.5 an unknown table, a missing or unknown op, a missing time, a row that is not an object, or a broken check is rejected');
select is(
  public.sync_push('[{"opId": "not-a-uuid", "table": "subjects", "op": "upsert", "row": {}}]'),
  '[{"opId": "not-a-uuid", "status": "rejected", "code": "SYNC-203"}]'::jsonb,
  '4.4.5 an op without a valid op ID is rejected, with the ID it sent');
select throws_ok(
  $$ select public.sync_push((select jsonb_agg(jsonb_build_object('opId', gen_random_uuid(), 'table', 'subjects', 'op', 'upsert', 'row', '{}'::jsonb))
     from generate_series(1, 101))) $$,
  '22023', 'at most 100 ops per push',
  'SEC-S-018 sync_push refuses a call with 101 ops');
select throws_ok($$ select public.sync_push('{"opId": "x"}') $$, '22023', 'ops must be an array',
  '4.4.5 sync_push refuses ops that are not an array');
select is(
  (select count(*)::int from jsonb_array_elements(public.sync_push((select jsonb_agg(jsonb_build_object(
     'opId', gen_random_uuid(), 'table', 'subjects', 'op', 'upsert', 'row', jsonb_build_object(
       'id', gen_random_uuid(), 'user_id', '00000000-0000-4000-8000-0000000001a1', 'name', 'Bulk ' || i,
       'target_percent', 75, 'color_index', i % 8, 'client_updated_at', '2026-12-01T10:00:00Z')))
     from generate_series(1, 100) as i))) e
   where e ->> 'status' = 'applied'),
  100,
  'SEC-S-018 a push of 100 ops runs, and each one applies');
select ok(
  exists (
    select 1 from pg_locks
    where locktype = 'advisory' and pid = pg_backend_pid() and objsubid = 1
      and ((classid::bigint << 32) | objid::bigint) = hashtextextended('00000000-0000-4000-8000-0000000001a1', 0)
  ),
  '4.4.5 sync_push holds the caller''s advisory lock until the transaction ends');

-- ---------------------------------------------------------------------------------------------
-- user_preferences (6.1, 6.6, D3).
-- ---------------------------------------------------------------------------------------------
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000020", "table": "user_preferences", "op": "upsert",
    "row": {"id": "00000000-0000-4000-8000-0000000001a1", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "theme": "dark", "client_updated_at": "2026-12-01T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '6.1 the first preferences change creates the row');
select results_eq(
  $$ select theme, font, motion_mode, notification_prefs -> 'quiet_hours' ->> 'from',
            (focus_settings ->> 'focus')::int, home_layout -> 'order' ->> 0
     from public.user_preferences where id = '00000000-0000-4000-8000-0000000001a1' $$,
  $$ values ('dark'::text, 'system'::text, 'apple'::text, '22:00'::text, 25, 'attendance'::text) $$,
  '6.6 the other preferences start from their defaults');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000021", "table": "user_preferences", "op": "upsert",
    "row": {"id": "00000000-0000-4000-8000-0000000001a1", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "motion_mode": "none", "client_updated_at": "2026-12-02T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  '6.1 a later preferences change is applied');
select results_eq(
  $$ select theme, motion_mode from public.user_preferences where id = '00000000-0000-4000-8000-0000000001a1' $$,
  $$ values ('dark'::text, 'none'::text) $$,
  '6.1 and keeps the earlier change');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000025", "table": "user_preferences", "op": "upsert",
    "row": {"id": "00000000-0000-4000-8000-0000000001a1", "user_id": "00000000-0000-4000-8000-0000000001a1",
            "theme": "light", "client_updated_at": "2026-11-01T10:00:00Z"}}]$$) -> 0 ->> 'status',
  'stale',
  '4.4.5 an older preferences change is stale');
select is(
  (select jsonb_agg(e ->> 'status') from jsonb_array_elements(public.sync_push($$[
    {"opId": "71000000-0000-4000-8000-000000000022", "table": "user_preferences", "op": "upsert",
     "row": {"id": "00000000-0000-4000-8000-0000000001b1", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "theme": "light", "client_updated_at": "2026-12-03T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000023", "table": "user_preferences", "op": "upsert",
     "row": {"id": "00000000-0000-4000-8000-0000000001a1", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "theme": "neon", "client_updated_at": "2026-12-03T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000024", "table": "user_preferences", "op": "upsert",
     "row": {"id": "00000000-0000-4000-8000-0000000001a1", "user_id": "00000000-0000-4000-8000-0000000001a1",
             "home_layout": [], "client_updated_at": "2026-12-03T10:00:00Z"}}]$$)) e),
  '["rejected", "rejected", "rejected"]'::jsonb,
  'SEC-S-023 preferences keyed to another user, an unknown theme or a JSON value of the wrong shape is rejected');

-- ---------------------------------------------------------------------------------------------
-- sync_pull (4.4.6).
-- ---------------------------------------------------------------------------------------------
select is(
  jsonb_array_length(public.sync_pull(0, 500) -> 'rows'),
  (select count(*)::int from public.subjects) + (select count(*)::int from public.user_preferences),
  '4.4.6 a pull from 0 returns every one of the caller''s rows across the synced tables');
select is_empty(
  $$ select 1 from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
     where e -> 'row' ->> 'user_id' <> '00000000-0000-4000-8000-0000000001a1' $$,
  '4.4.6 a pull returns only the caller''s rows');
select ok(
  exists (select 1 from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
          where e ->> 'table' = 'subjects' and e -> 'row' ->> 'deleted_at' is not null)
  and exists (select 1 from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') e
              where e ->> 'table' = 'user_preferences'),
  '4.4.6 a pull includes deleted rows and every synced table');
select ok(
  (select bool_and(seq < next_seq) from (
     select (e -> 'row' ->> 'sync_seq')::bigint as seq,
            lead((e -> 'row' ->> 'sync_seq')::bigint) over (order by position) as next_seq
     from jsonb_array_elements(public.sync_pull(0, 500) -> 'rows') with ordinality as t (e, position)) ordered
   where next_seq is not null),
  '4.4.6 rows come oldest first, by sync_seq');
select is(
  (public.sync_pull(0, 500) ->> 'max_seq')::bigint,
  (select max(sync_seq) from (select sync_seq from public.subjects union all select sync_seq from public.user_preferences) s),
  '4.4.6 max_seq is the last row''s sync_seq');
select is(
  (with recursive pages (cursor, got) as (
     select (page ->> 'max_seq')::bigint, jsonb_array_length(page -> 'rows')
     from (select public.sync_pull(0, 50) as page) first_page
     union all
     select (page ->> 'max_seq')::bigint, jsonb_array_length(page -> 'rows')
     from pages, lateral (select public.sync_pull(pages.cursor, 50) as page) next_page
     where pages.got = 50
   )
   select sum(got)::int from pages),
  jsonb_array_length(public.sync_pull(0, 500) -> 'rows'),
  '4.4.6 paging by max_seq, 50 rows at a time, returns every row once');
select is(
  public.sync_pull(9223372036854775806, 10),
  '{"rows": [], "max_seq": 9223372036854775806}'::jsonb,
  '4.4.6 with nothing new, the page is empty and the cursor stays');
select throws_ok($$ select public.sync_pull(0, 501) $$, '22023', 'limit must be from 1 to 500',
  'SEC-S-018 sync_pull returns at most 500 rows a call');
select throws_ok($$ select public.sync_pull(0, 0) $$, '22023', 'limit must be from 1 to 500',
  'SEC-S-018 sync_pull refuses a limit below 1');

-- No writes except through sync_push (6.7).
select throws_ok($$ update public.subjects set name = 'Direct' $$, '42501', null,
  '6.7 a student can''t update subjects directly');
select throws_ok(
  $$ insert into public.user_preferences (id, user_id, client_updated_at)
     values ('00000000-0000-4000-8000-0000000001a1', '00000000-0000-4000-8000-0000000001a1', now()) $$,
  '42501', null,
  '6.7 a student can''t insert preferences directly');
select throws_ok($$ select * from public.sync_applied_ops $$, '42501', null,
  '6.7 a student can''t read sync_applied_ops');

-- ---------------------------------------------------------------------------------------------
-- b1: RLS keeps a1's rows out of sight, and a1's op ID can't be reused.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001b1", "role": "authenticated"}', true);
select results_eq(
  $$ select id, name from public.subjects $$,
  $$ values ('61000000-0000-4000-8000-000000000002'::uuid, 'Algorithms'::text) $$,
  '6.7 another user sees only their own subject, unchanged by a1''s attempts');
select is_empty($$ select 1 from public.user_preferences $$,
  '6.7 another user doesn''t see a1''s preferences');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000002", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000002", "user_id": "00000000-0000-4000-8000-0000000001b1",
            "name": "Reused op", "client_updated_at": "2026-12-09T10:00:00Z"}}]$$),
  '[{"opId": "71000000-0000-4000-8000-000000000002", "status": "rejected", "code": "SYNC-203"}]'::jsonb,
  'SEC-S-023 an op ID another user already used is rejected');
select is(jsonb_array_length(public.sync_pull(0, 500) -> 'rows'), 1,
  '4.4.6 another user''s pull holds only their own row');

-- ---------------------------------------------------------------------------------------------
-- c1, a newcomer without a programme; D3's theme default.
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001c1", "role": "authenticated"}', true);
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-00000000002f", "table": "user_preferences", "op": "upsert",
    "row": {"id": "00000000-0000-4000-8000-0000000001c1", "user_id": "00000000-0000-4000-8000-0000000001c1",
            "theme": "neon", "client_updated_at": "2026-12-01T09:00:00Z"}}]$$) -> 0 ->> 'status',
  'rejected',
  '6.1 a first preferences change with a bad value is rejected');
select is_empty($$ select 1 from public.user_preferences $$,
  '6.1 and leaves no row behind');
select is(
  (select jsonb_agg(e ->> 'status') from jsonb_array_elements(public.sync_push($$[
    {"opId": "71000000-0000-4000-8000-000000000030", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000030", "user_id": "00000000-0000-4000-8000-0000000001c1",
             "term_id": "41000000-0000-4000-8000-000000000001", "name": "Linked", "target_percent": 75, "color_index": 0,
             "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000031", "table": "user_preferences", "op": "upsert",
     "row": {"id": "00000000-0000-4000-8000-0000000001c1", "user_id": "00000000-0000-4000-8000-0000000001c1",
             "motion_mode": "none", "client_updated_at": "2026-12-01T10:00:00Z"}}]$$)) e),
  '["rejected", "applied"]'::jsonb,
  'SEC-S-023 without a programme, a subject can''t link to a term');
select is((select theme from public.user_preferences), 'system',
  '6.1 D3 the theme starts as system (Match device)');
select throws_ok($$ select public.complete_onboarding() $$, '22023', 'choose a term first',
  'ONB-F-005 complete_onboarding needs a term');

-- ---------------------------------------------------------------------------------------------
-- d1 finishes onboarding (ONB-F-005, D4).
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001d1", "role": "authenticated"}', true);
select throws_ok($$ select public.complete_onboarding() $$, '22023', 'add at least one subject for the term',
  'ONB-F-005 complete_onboarding needs a subject in the term');
select is(
  public.sync_push($$[
    {"opId": "71000000-0000-4000-8000-000000000040", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000040", "user_id": "00000000-0000-4000-8000-0000000001d1",
             "term_id": "41000000-0000-4000-8000-000000000001", "name": "Gone", "target_percent": 75, "color_index": 0,
             "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000041", "table": "subjects", "op": "delete",
     "row": {"id": "61000000-0000-4000-8000-000000000040", "user_id": "00000000-0000-4000-8000-0000000001d1",
             "client_updated_at": "2026-12-01T11:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000042", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000041", "user_id": "00000000-0000-4000-8000-0000000001d1",
             "term_id": "41000000-0000-4000-8000-000000000001", "name": "Shelved", "target_percent": 75, "color_index": 1,
             "archived_at": "2026-12-01T10:00:00Z", "client_updated_at": "2026-12-01T10:00:00Z"}},
    {"opId": "71000000-0000-4000-8000-000000000043", "table": "subjects", "op": "upsert",
     "row": {"id": "61000000-0000-4000-8000-000000000042", "user_id": "00000000-0000-4000-8000-0000000001d1",
             "name": "No term", "target_percent": 75, "color_index": 2, "client_updated_at": "2026-12-01T10:00:00Z"}}]$$)
    @> '[{"status": "applied"}]'::jsonb
  and not public.sync_pull(0, 500) @> '{"rows": [{"row": {"term_id": "41000000-0000-4000-8000-000000000001", "deleted_at": null, "archived_at": null}}]}'::jsonb,
  true,
  'ONB-F-005 setup: d1''s only subjects in the term are deleted or archived');
select throws_ok($$ select public.complete_onboarding() $$, '22023', 'add at least one subject for the term',
  'ONB-F-005 a deleted or archived subject, or one outside the term, doesn''t count');
select is(
  public.sync_push($$[{"opId": "71000000-0000-4000-8000-000000000044", "table": "subjects", "op": "upsert",
    "row": {"id": "61000000-0000-4000-8000-000000000040", "user_id": "00000000-0000-4000-8000-0000000001d1",
            "deleted_at": null, "client_updated_at": "2026-12-01T12:00:00Z"}}]$$) -> 0 ->> 'status',
  'applied',
  'ONB-F-005 setup: d1 brings a subject in the term back');
select set_config('test.done', public.complete_onboarding()::text, true);
select is((select onboarded_at from public.profiles where id = '00000000-0000-4000-8000-0000000001d1'),
  current_setting('test.done')::timestamptz,
  'ONB-F-005 with a live subject in the term, complete_onboarding sets onboarded_at');
select is(public.complete_onboarding(), current_setting('test.done')::timestamptz,
  'ONB-F-005 calling it again returns the first time, unchanged');

-- ---------------------------------------------------------------------------------------------
-- Anonymous callers, the op log and the purge (PRV-P-007).
-- ---------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001e1", "role": "authenticated", "aal": "aal2"}', true);
select is(
  (select count(*)::int from public.subjects) + (select count(*)::int from public.user_preferences)
    + jsonb_array_length(public.sync_pull(0, 500) -> 'rows'),
  0,
  '6.7 a super admin sees no student''s subjects or preferences, by query or by pull');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select public.sync_push('[]') $$, '42501', null, '4.4.5 anonymous callers can''t push');
select throws_ok($$ select * from public.user_preferences $$, '42501', null, '6.7 anonymous callers can''t read preferences');
select throws_ok($$ select * from public.subjects $$, '42501', null, '6.7 anonymous callers can''t read subjects');

reset role;
select set_config('request.jwt.claims', '', true);
select is(
  (select array_agg(op_id::text order by op_id) from public.sync_applied_ops
   where op_id in ('71000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000006',
                   '71000000-0000-4000-8000-000000000009', '71000000-0000-4000-8000-00000000000c')),
  array['71000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-00000000000c'],
  '4.4.5 applied and stale ops are recorded; rejected ones aren''t, so the device can retry them');
select is_empty(
  $$ select table_name || ' ' || grantee || ' ' || privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role')
       and (table_name = 'sync_applied_ops'
            or (table_name in ('subjects', 'user_preferences') and (grantee = 'anon' or privilege_type <> 'SELECT'))) $$,
  '6.7 no role writes the synced tables, anon reads none, and no role touches sync_applied_ops');
select throws_ok($$ select public.purge_sync_applied_ops() $$, '42501', 'internal jobs only',
  'PRV-P-007 the purge refuses a caller without the service role');

insert into public.sync_applied_ops (op_id, user_id, applied_at) values
  ('79000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000001a1', now() - interval '31 days');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000001a1", "role": "authenticated"}', true);
select throws_ok($$ select public.purge_sync_applied_ops() $$, '42501', null,
  'PRV-P-007 a student can''t run the purge');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role": "service_role"}', true);
select is(public.purge_sync_applied_ops(), 1, 'PRV-P-007 the daily purge removes ops older than 30 days');
reset role;
select results_eq(
  $$ select count(*) filter (where op_id = '79000000-0000-4000-8000-000000000001')::int,
            count(*) filter (where op_id = '71000000-0000-4000-8000-000000000001')::int
     from public.sync_applied_ops $$,
  $$ values (0, 1) $$,
  'PRV-P-007 and keeps the recent ones');

select * from finish();
rollback;
