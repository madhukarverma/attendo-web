-- SEC-S-003 RLS coverage and 4.6 function rules, for every object in public. New tables, views
-- and functions are checked automatically; only the allow-lists below need a reviewed edit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'SEC-S-003 every public table has RLS enabled'
);

-- sync_applied_ops (Stage 1) is the one table allowed RLS on with no policy (6.7).
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
       and c.relname <> 'sync_applied_ops'
       and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) $$,
  'SEC-S-003 every public table has at least one policy (sync_applied_ops excepted)'
);

-- Reviewed public reads: 6.7 says everyone reads feature_flags. Nothing else may use `true`.
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public'
       and (qual = 'true' or with_check = 'true')
       and not (tablename = 'feature_flags' and policyname = 'feature_flags_select_all' and cmd = 'SELECT') $$,
  'SEC-S-003 no permissive true policy outside the reviewed public-read list'
);

select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and not coalesce(p.proconfig @> array['search_path=public'], false) $$,
  '4.6 every SECURITY DEFINER function in public sets search_path = public'
);

-- Reviewed calls without signing in: health(), and ical_feed(), which gives a student's calendar feed
-- to whoever has the hash of their link's token (CAL-F-010 item 7).
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and has_function_privilege('anon', p.oid, 'execute')
       and p.proname not in ('health', 'ical_feed') $$,
  '4.6 anon can execute no public function outside the reviewed list'
);

-- Trigger and helper functions are never callable through the API.
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('handle_new_user', 'new_friend_code', 'set_updated_at', 'set_sync_seq', 'audit_log_is_insert_only',
                         'sync_apply_op', 'sync_apply_subject', 'sync_apply_user_preferences',
                         'sync_apply_attendance_mark', 'natural_key_id',
                         'sync_apply_timetable_slot', 'sync_apply_personal_event', 'is_home_layout',
                         'restart_ical_token')
       and has_function_privilege('authenticated', p.oid, 'execute') $$,
  '4.6 trigger and helper functions are not executable by authenticated'
);

select * from finish();
rollback;
