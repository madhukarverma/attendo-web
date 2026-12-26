-- 6.1 profiles: the sign-up trigger, the friend code, RLS (6.7) and the column-level grant.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

-- Users, created the way Auth creates them. Each insert fires handle_new_user.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'asha@example.com',
   '{"display_name": "Asha K", "age_confirmed": true, "terms_version": "2026-12-01"}'),
  ('00000000-0000-4000-8000-00000000000b', 'bala@example.com',
   '{"full_name": "Bala Murugan", "avatar_url": "https://example.com/b.png"}'),
  ('00000000-0000-4000-8000-00000000000c', 'chitra.r@example.com', null),
  ('00000000-0000-4000-8000-00000000000d', 'dev@example.com',
   '{"display_name": "   ", "full_name": ""}'),
  ('00000000-0000-4000-8000-00000000000e', 'esha@example.com',
   '{"display_name": "Esha", "age_confirmed": "yes", "terms_version": "2026-12-01"}'),
  ('00000000-0000-4000-8000-00000000000f', 'farhan@example.com',
   '{"display_name": "Farhan", "age_confirmed": true}'),
  ('00000000-0000-4000-8000-000000000010', null, '{"display_name": 42, "age_confirmed": [true]}'),
  ('00000000-0000-4000-8000-000000000011', 'long@example.com',
   json_build_object('display_name', repeat('x', 80))::jsonb),
  ('00000000-0000-4000-8000-000000000012', 'admin@example.com', '{"display_name": "Admin"}'),
  ('00000000-0000-4000-8000-000000000013', 'ab@example.com', '{"display_name": "A", "full_name": " B "}'),
  ('00000000-0000-4000-8000-000000000014', 'cut@example.com',
   json_build_object('display_name', repeat('x', 59) || ' yyyy')::jsonb),
  ('00000000-0000-4000-8000-000000000015', 'z@example.com', null),
  ('00000000-0000-4000-8000-000000000016', 'gita@example.com',
   '{"display_name": "Gita", "terms_version": "2026-12-01"}');

insert into public.platform_roles (user_id, role, granted_by)
values ('00000000-0000-4000-8000-000000000012', 'admin', '00000000-0000-4000-8000-000000000012');

-- Auth's own table keeps a second account out, whichever way it would be made (ADR-0037).
select throws_ok(
  $$ insert into auth.users (id, email)
     values ('00000000-0000-4000-8000-000000000017', 'asha@example.com') $$,
  '23505', null, 'AUTH-F-008 one email has one account');

-- Trigger (6.1, AUTH-F-002)
select is((select count(*)::int from public.profiles), 13, '6.1 every new auth user gets a profile');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  'Asha K', '6.1 display name comes from sign-up metadata');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000b'),
  'Bala Murugan', '6.1 display name falls back to Google full_name');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000c'),
  'chitra.r', '6.1 display name falls back to the email prefix');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000d'),
  'dev', '6.1 blank metadata names fall through to the email prefix');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-000000000010'),
  '42', '6.1 odd metadata types never fail the sign-up');
select is((select char_length(display_name) from public.profiles where id = '00000000-0000-4000-8000-000000000011'),
  60, '6.1 a long display name is cut to 60 characters');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-000000000013'),
  'ab', 'AUTH-F-002 names under 2 characters fall through to the next candidate');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-000000000014'),
  repeat('x', 59), '6.1 a name cut at 60 loses the space it was cut at');
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-000000000015'),
  'Student', '6.1 with no usable name the profile is called Student');
select isnt((select age_confirmed_at from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  null, 'AUTH-F-002 email sign-up with consent records age_confirmed_at');
select is((select terms_version from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  '2026-12-01', 'AUTH-F-002 email sign-up records terms_version');
select is((select count(*)::int from public.profiles
  where id in ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-00000000000e',
               '00000000-0000-4000-8000-00000000000f', '00000000-0000-4000-8000-000000000010',
               '00000000-0000-4000-8000-000000000016')
    and age_confirmed_at is null and terms_version is null),
  5, 'AUTH-F-002 Google sign-ups and missing, incomplete or non-boolean consent leave both fields null');
select is((select count(*)::int from public.profiles where friend_code !~ '^[A-HJ-NP-Z2-9]{6}$'),
  0, '6.1 every friend code is 6 characters from A-Z and 2-9 without 0, O, 1 or I');
select is((select count(distinct friend_code)::int from public.profiles), 13, '6.1 friend codes are unique');
select is_empty(
  $$ select code from (select public.new_friend_code() as code from generate_series(1, 500)) g
     where code !~ '^[A-HJ-NP-Z2-9]{6}$' $$,
  '6.1 new_friend_code only uses the allowed alphabet (500 draws)');
select throws_ok(
  $$ insert into public.profiles (id, display_name, friend_code)
     values ('00000000-0000-4000-8000-00000000000a', 'Dup', 'OOOOOO') $$,
  '23514', null, '6.1 the friend code check rejects O');
select throws_ok(
  $$ insert into public.profiles (id, display_name, friend_code)
     values (gen_random_uuid(), 'A', 'ABCDEF') $$,
  '23514', null, 'AUTH-F-002 the display name check rejects 1 character');
select throws_ok(
  $$ insert into public.profiles (id, display_name, friend_code)
     values (gen_random_uuid(), repeat('x', 61), 'ABCDEF') $$,
  '23514', null, 'AUTH-F-002 the display name check rejects 61 characters');
select throws_ok(
  $$ insert into public.profiles (id, display_name, friend_code)
     values (gen_random_uuid(), ' Asha', 'ABCDEF') $$,
  '23514', null, 'AUTH-F-002 the display name check rejects leading or trailing spaces');

-- RLS: the owner sees their own row only
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-00000000000a", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 1, '6.7 a user sees only their own profile');
select is((select id from public.profiles), '00000000-0000-4000-8000-00000000000a'::uuid, '6.7 and it is their row');

-- Column-level grant: display_name, avatar_url and share_* only
select lives_ok(
  $$ update public.profiles set display_name = 'Asha', avatar_url = null,
       share_attendance_with_friends = false, share_grades_with_friends = true, share_with_teachers = true
     where id = '00000000-0000-4000-8000-00000000000a' $$,
  '6.7 the owner may update display_name, avatar_url and the share flags');
select is(
  (select row(display_name, avatar_url, share_attendance_with_friends, share_grades_with_friends,
              share_with_teachers)::text
   from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  row('Asha', null::text, false, true, true)::text, '6.7 and the new values are stored');
select throws_ok(
  $$ update public.profiles set display_name = 'A' where id = '00000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'AUTH-F-002 the owner cannot set a 1-character name');
select throws_ok(
  $$ update public.profiles set is_teacher_verified = true where id = '00000000-0000-4000-8000-00000000000a' $$,
  '42501', null, '6.7 the owner may not set is_teacher_verified');
select throws_ok(
  $$ update public.profiles set friend_code = 'ABCDEF' where id = '00000000-0000-4000-8000-00000000000a' $$,
  '42501', null, '6.7 the owner may not change the friend code');
select throws_ok(
  $$ update public.profiles set onboarded_at = now(), suspended_until = null where id = '00000000-0000-4000-8000-00000000000a' $$,
  '42501', null, '6.7 the owner may not change onboarding or moderation columns');
select throws_ok(
  $$ insert into public.profiles (id, display_name, friend_code) values (gen_random_uuid(), 'X', 'ABCDEF') $$,
  '42501', null, '6.7 users cannot insert profiles');
select throws_ok(
  $$ delete from public.profiles where id = '00000000-0000-4000-8000-00000000000a' $$,
  '42501', null, '6.7 users cannot delete profiles');

-- Another user's row: invisible and unchanged
update public.profiles set display_name = 'Hacked' where id = '00000000-0000-4000-8000-00000000000b';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000b'),
  'Bala Murugan', '6.7 a user cannot update another user''s profile');

-- Admin sees everyone
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-000000000012", "role": "authenticated"}', true);
select is((select count(*)::int from public.profiles), 13, '6.7 an admin sees every profile');
update public.profiles set display_name = 'Changed by admin' where id = '00000000-0000-4000-8000-00000000000b';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000b'),
  'Bala Murugan', '6.7 an admin cannot edit another user''s profile directly (RPCs only)');

-- Anonymous: no access at all
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select count(*) from public.profiles $$, '42501', null, '6.7 anonymous users cannot read profiles');
reset role;

-- Deleting the auth user removes the profile
delete from auth.users where id = '00000000-0000-4000-8000-00000000000c';
select is((select count(*)::int from public.profiles where id = '00000000-0000-4000-8000-00000000000c'),
  0, '6.1 deleting the auth user deletes the profile');

select * from finish();
rollback;
