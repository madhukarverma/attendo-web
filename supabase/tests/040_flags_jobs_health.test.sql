-- 6.5 feature_flags and job_runs (6.7, clarification c), and health() (OPS-N-003).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'student@example.com'),
  ('00000000-0000-4000-8000-0000000000c2', 'dev@example.com'),
  ('00000000-0000-4000-8000-0000000000c3', 'admin@example.com');
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-0000000000c2', 'developer'),
  ('00000000-0000-4000-8000-0000000000c3', 'admin');
insert into public.feature_flags (key, enabled, description) values ('calendar_sync', false, 'Stage 3 feed');
insert into public.job_runs (job, ok, counts) values ('tick', true, '{"sent": 0}');

-- feature_flags: everyone reads
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select is((select count(*)::int from public.feature_flags), 1, '6.7 anonymous users read feature flags');
select throws_ok($$ insert into public.feature_flags (key) values ('x') $$, '42501', null,
  '6.7 anonymous users cannot write feature flags');
select is(public.health(), 'ok', 'OPS-N-003 health() answers without signing in');
select throws_ok($$ select count(*) from public.job_runs $$, '42501', null, '6.7 anonymous users cannot read job runs');
reset role;

set local role authenticated;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}', true);
select is((select count(*)::int from public.feature_flags), 1, '6.7 a student reads feature flags');
select throws_ok($$ insert into public.feature_flags (key) values ('student_flag') $$, '42501', null,
  '6.7 a student cannot add a feature flag');
update public.feature_flags set enabled = true where key = 'calendar_sync';
select is((select enabled from public.feature_flags where key = 'calendar_sync'), false,
  '6.7 a student cannot switch a feature flag');
select is((select count(*)::int from public.job_runs), 0, '6.7 a student cannot read job runs');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000c2", "role": "authenticated"}', true);
select throws_ok($$ insert into public.feature_flags (key) values ('dev_flag') $$, '42501', null,
  'clarification c: a developer cannot write flags until Stage 9 (staging only)');
select is((select count(*)::int from public.job_runs), 1, '6.7 a developer reads job runs');
select throws_ok($$ insert into public.job_runs (job) values ('daily') $$, '42501', null,
  '6.7 only internal jobs write job runs');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000c3", "role": "authenticated"}', true);
select lives_ok($$ insert into public.feature_flags (key, enabled) values ('admin_flag', true) $$,
  '6.7 an admin adds a feature flag');
select lives_ok($$ update public.feature_flags set enabled = true where key = 'calendar_sync' $$,
  '6.7 an admin switches a feature flag');
select is((select enabled from public.feature_flags where key = 'calendar_sync'), true, '6.7 and the change sticks');
select lives_ok($$ delete from public.feature_flags where key = 'admin_flag' $$, '6.7 an admin deletes a feature flag');
select is((select count(*)::int from public.job_runs), 1, '6.7 an admin reads job runs');
reset role;

select * from finish();
rollback;
