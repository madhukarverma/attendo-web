-- 6.1 platform_roles and has_platform_role (section 7, 6.7).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'student@example.com'),
  ('00000000-0000-4000-8000-0000000000a2', 'mod@example.com'),
  ('00000000-0000-4000-8000-0000000000a3', 'admin@example.com'),
  ('00000000-0000-4000-8000-0000000000a4', 'super@example.com');
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-0000000000a2', 'moderator'),
  ('00000000-0000-4000-8000-0000000000a2', 'developer'),
  ('00000000-0000-4000-8000-0000000000a3', 'admin'),
  ('00000000-0000-4000-8000-0000000000a4', 'super_admin');

set local role authenticated;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);
select is((select count(*)::int from public.platform_roles), 0, '6.7 a student sees no platform roles');
select is(public.has_platform_role('moderator', 'admin', 'super_admin'), false, '7 a student holds no platform role');
select throws_ok(
  $$ insert into public.platform_roles (user_id, role) values ('00000000-0000-4000-8000-0000000000a1', 'super_admin') $$,
  '42501', null, '6.7 a user cannot grant themselves a role');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a2", "role": "authenticated"}', true);
select is((select count(*)::int from public.platform_roles), 2, '6.7 a moderator sees only their own role rows');
select is(public.has_platform_role('moderator'), true, '7 has_platform_role finds a held role');
select is(public.has_platform_role('admin', 'super_admin'), false, '7 has_platform_role is false for roles not held');
select throws_ok(
  $$ delete from public.platform_roles where user_id = '00000000-0000-4000-8000-0000000000a2' $$,
  '42501', null, '6.7 a staff member cannot remove roles directly');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a3", "role": "authenticated"}', true);
select is((select count(*)::int from public.platform_roles), 4, '6.7 an admin sees every role');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a4", "role": "authenticated"}', true);
select is((select count(*)::int from public.platform_roles), 4, '6.7 a super admin sees every role');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select count(*) from public.platform_roles $$, '42501', null, '6.7 anonymous users cannot read roles');
select throws_ok($$ select public.has_platform_role('admin') $$, '42501', null, '4.6 anonymous users cannot call has_platform_role');
reset role;

select * from finish();
rollback;
