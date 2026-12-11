-- 6.5 audit_log: insert-only for everyone, admins read it, developers read actions only (section 7).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000b1', 'student@example.com'),
  ('00000000-0000-4000-8000-0000000000b2', 'dev@example.com'),
  ('00000000-0000-4000-8000-0000000000b3', 'admin@example.com');
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-0000000000b2', 'developer'),
  ('00000000-0000-4000-8000-0000000000b3', 'admin');

-- Internal jobs write with the service role.
set local role service_role;
select lives_ok(
  $$ insert into public.audit_log (actor_id, action, target_type, target_id, metadata)
     values ('00000000-0000-4000-8000-0000000000b3', 'role.grant', 'profile', '00000000-0000-4000-8000-0000000000b2', '{"role": "developer"}') $$,
  '6.5 the service role can append to the audit log');
-- No update, delete or truncate grant: refused before the insert-only trigger is reached.
select throws_ok($$ update public.audit_log set action = 'edited' $$, '42501', null,
  '6.5 the service role cannot update audit entries');
select throws_ok($$ delete from public.audit_log $$, '42501', null,
  '6.5 the service role cannot delete audit entries');
select throws_ok($$ truncate public.audit_log $$, '42501', null,
  '6.5 the service role cannot truncate the audit log');
reset role;
-- The table owner holds every grant, so the trigger is what stops it.
select throws_ok($$ truncate public.audit_log $$, '42501', 'audit_log is insert-only',
  '6.5 not even the owner can truncate the audit log');
select throws_ok($$ update public.audit_log set metadata = '{}' $$, '42501', 'audit_log is insert-only',
  '6.5 not even the owner can update audit entries');

set local role authenticated;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000b1", "role": "authenticated"}', true);
select is((select count(*)::int from public.audit_log), 0, '6.7 a student cannot read the audit log');
select is((select count(*)::int from public.audit_log_actions), 0, '6.7 a student cannot read audit actions');
select throws_ok(
  $$ insert into public.audit_log (action) values ('forged') $$,
  '42501', null, '6.7 users cannot write audit entries');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000b2", "role": "authenticated"}', true);
select is((select count(*)::int from public.audit_log), 0, '7 a developer cannot read full audit entries');
select is((select count(*)::int from public.audit_log_actions), 1, '7 a developer reads audit actions');
select columns_are('public', 'audit_log_actions', array['id', 'action', 'created_at'],
  '7 the developer view has only id, action and created_at');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000b3", "role": "authenticated"}', true);
select is((select count(*)::int from public.audit_log), 1, '7 an admin reads the audit log');
select is((select action from public.audit_log), 'role.grant', '7 and sees the full entry');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select count(*) from public.audit_log $$, '42501', null, '6.7 anonymous users cannot read the audit log');
select throws_ok($$ select count(*) from public.audit_log_actions $$, '42501', null, '6.7 anonymous users cannot read audit actions');
reset role;

select * from finish();
rollback;
