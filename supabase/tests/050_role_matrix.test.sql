-- Every platform role against every Stage 0 table and a student's own rows (section 7, 6.7): what each
-- role reads and writes. Students, moderators and maintainers see only their own rows; developers
-- add audit actions and job runs; admins and super admins read everything and write feature flags,
-- but no staff role reads a student's marks, classes, events or calendar link.
begin;
create extension if not exists pgtap with schema extensions;
select plan(61);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'student@example.com'),
  ('00000000-0000-4000-8000-0000000000d2', 'moderator@example.com'),
  ('00000000-0000-4000-8000-0000000000d3', 'maintainer@example.com'),
  ('00000000-0000-4000-8000-0000000000d4', 'developer@example.com'),
  ('00000000-0000-4000-8000-0000000000d5', 'admin@example.com'),
  ('00000000-0000-4000-8000-0000000000d6', 'superadmin@example.com');
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-0000000000d2', 'moderator'),
  ('00000000-0000-4000-8000-0000000000d3', 'maintainer'),
  ('00000000-0000-4000-8000-0000000000d4', 'developer'),
  ('00000000-0000-4000-8000-0000000000d5', 'admin'),
  ('00000000-0000-4000-8000-0000000000d6', 'super_admin');
insert into public.audit_log (action) values ('flag.set');
insert into public.job_runs (job, ok) values ('daily', true);
insert into public.feature_flags (key, description) values ('shared_flag', 'seed');
insert into public.subjects (id, user_id, name, target_percent, color_index, client_updated_at) values
  ('63000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d1', 'Data Structures', 75, 0, '2026-09-01T00:00:00Z');
insert into public.attendance_marks (id, user_id, subject_id, date, status, client_updated_at) values
  ('73000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d1', '63000000-0000-4000-8000-0000000000d1', '2026-09-15', 'present', '2026-09-15T09:00:00Z');
insert into public.timetable_slots (id, user_id, subject_id, weekday, starts_at, ends_at, client_updated_at) values
  ('73000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000d1', '63000000-0000-4000-8000-0000000000d1', 1, '09:00', '10:00', '2026-09-15T09:00:00Z');
insert into public.personal_events (id, user_id, starts_on, ends_on, kind, title, client_updated_at) values
  ('73000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000d1', '2026-10-05', '2026-10-05', 'exam', 'Quiz', '2026-09-15T09:00:00Z');
insert into public.ical_tokens (user_id, token_hash) values
  ('00000000-0000-4000-8000-0000000000d1', repeat('0', 64));

-- How many classes, events and calendar links the caller sees.
create function pg_temp.timetable_and_calendar() returns int language sql stable as $$
  select ((select count(*) from public.timetable_slots) + (select count(*) from public.personal_events)
    + (select count(*) from public.ical_tokens))::int
$$;
grant execute on function pg_temp.timetable_and_calendar() to authenticated;

set local role authenticated;

-- student
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 1,
  '6.7 a student sees only their own profile');
select is((select count(*)::int from public.platform_roles), 0,
  '6.7 a student sees no roles');
select is((select count(*)::int from public.audit_log), 0,
  '7 a student cannot read full audit entries');
select is((select count(*)::int from public.audit_log_actions), 0,
  '7 a student cannot read audit actions');
select is((select count(*)::int from public.job_runs), 0,
  '7 a student cannot read job runs');
select is((select count(*)::int from public.attendance_marks), 1,
  '6.7 a student sees their own marks');
select is(pg_temp.timetable_and_calendar(), 3,
  '6.7 a student sees their own class, event and calendar link');
select throws_ok($$ insert into public.feature_flags (key) values ('flag_student') $$, '42501', null,
  '6.7 a student cannot add a feature flag');
update public.feature_flags set description = 'student' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'seed',
  '6.7 a student cannot edit a feature flag');
delete from public.feature_flags where key = 'shared_flag';
select is((select count(*)::int from public.feature_flags where key = 'shared_flag'), 1,
  '6.7 a student cannot delete a feature flag');
update public.profiles set display_name = 'Edited by student' where id = '00000000-0000-4000-8000-0000000000d2';

-- moderator
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d2", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 1,
  '6.7 a moderator sees only their own profile');
select is((select count(*)::int from public.platform_roles), 1,
  '6.7 a moderator sees only their own role');
select is((select count(*)::int from public.audit_log), 0,
  '7 a moderator cannot read full audit entries');
select is((select count(*)::int from public.audit_log_actions), 0,
  '7 a moderator cannot read audit actions');
select is((select count(*)::int from public.job_runs), 0,
  '7 a moderator cannot read job runs');
select is((select count(*)::int from public.attendance_marks), 0,
  '6.7 a moderator sees no student''s marks');
select is(pg_temp.timetable_and_calendar(), 0,
  '6.7 a moderator sees no student''s classes, events or calendar link');
select throws_ok($$ insert into public.feature_flags (key) values ('flag_moderator') $$, '42501', null,
  '6.7 a moderator cannot add a feature flag');
update public.feature_flags set description = 'moderator' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'seed',
  '6.7 a moderator cannot edit a feature flag');
delete from public.feature_flags where key = 'shared_flag';
select is((select count(*)::int from public.feature_flags where key = 'shared_flag'), 1,
  '6.7 a moderator cannot delete a feature flag');
update public.profiles set display_name = 'Edited by moderator' where id = '00000000-0000-4000-8000-0000000000d1';

-- maintainer
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d3", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 1,
  '6.7 a maintainer sees only their own profile');
select is((select count(*)::int from public.platform_roles), 1,
  '6.7 a maintainer sees only their own role');
select is((select count(*)::int from public.audit_log), 0,
  '7 a maintainer cannot read full audit entries');
select is((select count(*)::int from public.audit_log_actions), 0,
  '7 a maintainer cannot read audit actions');
select is((select count(*)::int from public.job_runs), 0,
  '7 a maintainer cannot read job runs');
select is((select count(*)::int from public.attendance_marks), 0,
  '6.7 a maintainer sees no student''s marks');
select is(pg_temp.timetable_and_calendar(), 0,
  '6.7 a maintainer sees no student''s classes, events or calendar link');
select throws_ok($$ insert into public.feature_flags (key) values ('flag_maintainer') $$, '42501', null,
  '6.7 a maintainer cannot add a feature flag');
update public.feature_flags set description = 'maintainer' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'seed',
  '6.7 a maintainer cannot edit a feature flag');
delete from public.feature_flags where key = 'shared_flag';
select is((select count(*)::int from public.feature_flags where key = 'shared_flag'), 1,
  '6.7 a maintainer cannot delete a feature flag');
update public.profiles set display_name = 'Edited by maintainer' where id = '00000000-0000-4000-8000-0000000000d1';

-- developer
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d4", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 1,
  '6.7 a developer sees only their own profile');
select is((select count(*)::int from public.platform_roles), 1,
  '6.7 a developer sees only their own role');
select is((select count(*)::int from public.audit_log), 0,
  '7 a developer cannot read full audit entries');
select is((select count(*)::int from public.audit_log_actions), 1,
  '7 a developer reads audit actions');
select is((select count(*)::int from public.job_runs), 1,
  '7 a developer reads job runs');
select is((select count(*)::int from public.attendance_marks), 0,
  '6.7 a developer sees no student''s marks');
select is(pg_temp.timetable_and_calendar(), 0,
  '6.7 a developer sees no student''s classes, events or calendar link');
select throws_ok($$ insert into public.feature_flags (key) values ('flag_developer') $$, '42501', null,
  '6.7 a developer cannot add a feature flag');
update public.feature_flags set description = 'developer' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'seed',
  '6.7 a developer cannot edit a feature flag');
delete from public.feature_flags where key = 'shared_flag';
select is((select count(*)::int from public.feature_flags where key = 'shared_flag'), 1,
  '6.7 a developer cannot delete a feature flag');
update public.profiles set display_name = 'Edited by developer' where id = '00000000-0000-4000-8000-0000000000d1';

-- admin
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d5", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 6,
  '6.7 an admin sees every profile');
select is((select count(*)::int from public.platform_roles), 5,
  '6.7 an admin sees every role');
select is((select count(*)::int from public.audit_log), 1,
  '7 an admin reads full audit entries');
select is((select count(*)::int from public.audit_log_actions), 1,
  '7 an admin reads audit actions');
select is((select count(*)::int from public.job_runs), 1,
  '7 an admin reads job runs');
select is((select count(*)::int from public.attendance_marks), 0,
  '6.7 an admin sees no student''s marks');
select is(pg_temp.timetable_and_calendar(), 0,
  '6.7 an admin sees no student''s classes, events or calendar link');
select lives_ok($$ insert into public.feature_flags (key) values ('flag_admin') $$,
  '6.7 an admin adds a feature flag');
update public.feature_flags set description = 'admin' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'admin',
  '6.7 an admin edits a feature flag');
delete from public.feature_flags where key = 'flag_admin';
select is((select count(*)::int from public.feature_flags where key = 'flag_admin'), 0,
  '6.7 an admin deletes a feature flag');
update public.profiles set display_name = 'Edited by admin' where id = '00000000-0000-4000-8000-0000000000d1';

-- super admin
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000d6", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 6,
  '6.7 a super admin sees every profile');
select is((select count(*)::int from public.platform_roles), 5,
  '6.7 a super admin sees every role');
select is((select count(*)::int from public.audit_log), 1,
  '7 a super admin reads full audit entries');
select is((select count(*)::int from public.audit_log_actions), 1,
  '7 a super admin reads audit actions');
select is((select count(*)::int from public.job_runs), 1,
  '7 a super admin reads job runs');
select is((select count(*)::int from public.attendance_marks), 0,
  '6.7 a super admin sees no student''s marks');
select is(pg_temp.timetable_and_calendar(), 0,
  '6.7 a super admin sees no student''s classes, events or calendar link');
select lives_ok($$ insert into public.feature_flags (key) values ('flag_super_admin') $$,
  '6.7 a super admin adds a feature flag');
update public.feature_flags set description = 'super_admin' where key = 'shared_flag';
select is((select description from public.feature_flags where key = 'shared_flag'), 'super_admin',
  '6.7 a super admin edits a feature flag');
delete from public.feature_flags where key = 'flag_super_admin';
select is((select count(*)::int from public.feature_flags where key = 'flag_super_admin'), 0,
  '6.7 a super admin deletes a feature flag');
update public.profiles set display_name = 'Edited by super admin' where id = '00000000-0000-4000-8000-0000000000d1';

reset role;
select is((select count(*)::int from public.profiles where display_name like 'Edited by %'), 0,
  '6.7 no role edits another user''s profile directly (RPCs only)');

select * from finish();
rollback;
