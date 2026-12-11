-- Stage 0 base migration (TG9): spec 6.0, 6.1, 6.5, 6.7, 6.8, 4.4.2, 4.6, SEC-S-003, SEC-S-008,
-- ADR-0005. Once this is on main it is never edited: later changes are new migrations (rule 0.4.6).
--
-- Grants are explicit. New tables, functions and sequences in public get no privileges by
-- default, not even for the service role, so every grant below is deliberate and RLS decides which
-- rows a grant reaches. Every later migration grants what its own objects need.

-- ---------------------------------------------------------------------------------------------
-- Default privileges: nothing is exposed to the Data API unless granted here.
-- ---------------------------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from anon, authenticated, service_role;
-- PUBLIC's execute right on new functions is a global default, which a per-schema line cannot take
-- away.
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------------------------
-- 6.0 Enums
-- ---------------------------------------------------------------------------------------------
create type public.platform_role as enum ('super_admin', 'admin', 'moderator', 'maintainer', 'developer');
create type public.group_role as enum ('student', 'class_rep', 'teacher');
create type public.mark_status as enum ('present', 'absent', 'cancelled');
create type public.calendar_kind as enum ('classes_start', 'classes_end', 'holiday', 'exam', 'deadline', 'event');
create type public.change_kind as enum ('cancelled', 'room_change', 'time_change', 'extra_class');
create type public.focus_kind as enum ('focus', 'short_break', 'long_break');
create type public.card_priority as enum ('none', 'low', 'medium', 'high');

-- 4.4.2: every synced row takes its sync_seq from this one global sequence.
create sequence public.sync_seq_global as bigint;

-- ---------------------------------------------------------------------------------------------
-- Trigger functions
-- ---------------------------------------------------------------------------------------------

-- Sets updated_at on every update.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 4.4.2: synced tables get a fresh sync_seq and updated_at on every insert and update, so pull
-- (4.4.6) can page by sync_seq. Attached to each synced table when it is created (Stage 1 on). It
-- runs as the writer, so the migration that adds a synced table also grants usage on
-- sync_seq_global to each role that writes it.
create function public.set_sync_seq()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.sync_seq := nextval('public.sync_seq_global');
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6.1 profiles
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- 2 to 60 characters with no leading or trailing spaces (AUTH-F-002).
  display_name text not null
    check (char_length(display_name) between 2 and 60 and display_name = btrim(display_name)),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  -- Foreign keys to institutions, programmes and terms arrive in Stage 1 (clarification b).
  institution_id uuid,
  programme_id uuid,
  current_term_id uuid,
  -- 6 characters from A-Z and 2-9, without 0, O, 1 or I.
  friend_code text not null unique check (friend_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  share_attendance_with_friends boolean not null default true,
  share_grades_with_friends boolean not null default false,
  share_with_teachers boolean not null default false,
  onboarded_at timestamptz,
  age_confirmed_at timestamptz,
  terms_version text check (terms_version is null or char_length(terms_version) between 1 and 40),
  is_teacher_verified boolean not null default false,
  deletion_requested_at timestamptz,
  suspended_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_institution_id_idx on public.profiles (institution_id);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- 6.1 platform_roles and the role check every staff policy uses
-- ---------------------------------------------------------------------------------------------
create table public.platform_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.platform_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- True when the signed-in user holds any of the given platform roles. SECURITY DEFINER so a
-- policy can call it without the platform_roles policies applying recursively.
create function public.has_platform_role(variadic wanted public.platform_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_roles
    where user_id = (select auth.uid())
      and role = any (wanted)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- New users: a profile for every auth.users row, from a trigger that never fails (6.1)
-- ---------------------------------------------------------------------------------------------

-- A random friend code: 6 characters from a 32-character alphabet. 256 is a multiple of 32, so
-- byte % 32 picks every character with the same chance.
create function public.new_friend_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  code text := '';
begin
  for i in 0..5 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

-- Sign-up metadata (supabase.auth.signUp options.data), read here and nowhere else:
--   display_name  text, 2 to 60 characters (AUTH-F-002)
--   age_confirmed boolean true (the 18+ confirmation)
--   terms_version text, the accepted terms version
-- Google sign-ups carry full_name instead and no consent, so their consent fields stay null until
-- /welcome. The display name is the first of display_name, full_name and the email prefix that
-- still has 2 characters once trimmed and cut to 60, else 'Student'.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  candidate text;
  chosen_name text := 'Student';
  consent boolean := false;
  terms text;
begin
  begin
    foreach candidate in array array[
      meta ->> 'display_name',
      meta ->> 'full_name',
      split_part(coalesce(new.email, ''), '@', 1)
    ] loop
      candidate := btrim(left(btrim(coalesce(candidate, '')), 60));
      if char_length(candidate) >= 2 then
        chosen_name := candidate;
        exit;
      end if;
    end loop;

    terms := nullif(btrim(meta ->> 'terms_version'), '');
    -- coalesce: a missing age_confirmed makes the expression null, which must mean no consent.
    consent := coalesce(
      jsonb_typeof(meta -> 'age_confirmed') = 'boolean'
        and (meta ->> 'age_confirmed')::boolean
        and terms is not null
        and char_length(terms) <= 40,
      false);
    if not consent then
      terms := null;
    end if;
  exception when others then
    chosen_name := 'Student';
    consent := false;
    terms := null;
  end;

  -- Retry on a friend_code collision; stop at the 10th try rather than fail the sign-up.
  for attempt in 1..10 loop
    begin
      insert into public.profiles (id, display_name, friend_code, age_confirmed_at, terms_version)
      values (
        new.id,
        chosen_name,
        public.new_friend_code(),
        case when consent then now() end,
        terms
      );
      return new;
    exception
      when unique_violation then
        if exists (select 1 from public.profiles where id = new.id) then
          return new;
        end if;
      when others then
        raise warning 'handle_new_user: profile insert failed (sqlstate %)', sqlstate;
        return new;
    end;
  end loop;

  raise warning 'handle_new_user: no free friend code after 10 tries';
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- 6.5 audit_log: insert-only, for everyone including the service role
-- ---------------------------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  -- No foreign key: entries outlive the accounts they mention.
  actor_id uuid,
  action text not null check (char_length(action) between 1 and 100),
  target_type text check (target_type is null or char_length(target_type) <= 50),
  target_id text check (target_id is null or char_length(target_id) <= 100),
  -- Never personal content (6.5): ids, counts and codes only.
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);

create function public.audit_log_is_insert_only()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'audit_log is insert-only'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_no_update_or_delete
before update or delete on public.audit_log
for each row execute function public.audit_log_is_insert_only();

create trigger audit_log_no_truncate
before truncate on public.audit_log
for each statement execute function public.audit_log_is_insert_only();

-- Developers read actions and times only (section 7). The view runs as its owner, so it reads past
-- audit_log's admin-only policy, and its own filter lets only developers and above see rows.
create view public.audit_log_actions
with (security_barrier = true)
as
select id, action, created_at
from public.audit_log
where (select public.has_platform_role('developer', 'admin', 'super_admin'));

-- ---------------------------------------------------------------------------------------------
-- 6.5 feature_flags and job_runs
-- ---------------------------------------------------------------------------------------------
create table public.feature_flags (
  key text primary key check (key ~ '^[a-z][a-z0-9_.-]{0,62}$'),
  enabled boolean not null default false,
  description text check (description is null or char_length(description) <= 300),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create trigger feature_flags_set_updated_at
before update on public.feature_flags
for each row execute function public.set_updated_at();

create table public.job_runs (
  id bigint generated always as identity primary key,
  job text not null check (job in ('tick', 'daily', 'weekly')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  counts jsonb,
  error_code text check (error_code is null or error_code ~ '^[A-Z]{3}-[0-9]{3}$'),
  created_at timestamptz not null default now()
);

create index job_runs_job_started_at_idx on public.job_runs (job, started_at desc);

-- ---------------------------------------------------------------------------------------------
-- health(): the database part of /api/health (OPS-N-003). Callable without signing in.
-- ---------------------------------------------------------------------------------------------
create function public.health()
returns text
language sql
stable
set search_path = public
as $$
  select 'ok'::text;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6.7 Row Level Security: on for every table, default deny, then one policy per rule. Role checks
-- sit in (select ...) so Postgres runs them once per query, not once per row.
-- ---------------------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.platform_roles enable row level security;
alter table public.audit_log enable row level security;
alter table public.feature_flags enable row level security;
alter table public.job_runs enable row level security;

-- profiles: own row; admins and super admins see everyone. Friends and group members read
-- limited columns through views that arrive with those features (Stages 4 and 8).
create policy profiles_select_own on public.profiles
for select to authenticated
using (id = (select auth.uid()));

create policy profiles_select_admin on public.profiles
for select to authenticated
using ((select public.has_platform_role('admin', 'super_admin')));

-- The column-level grant below limits this to display_name, avatar_url and the share_* flags.
create policy profiles_update_own on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- platform_roles: own rows; admin and above see all. Writes only through the grant RPC (Stage 4).
create policy platform_roles_select_own on public.platform_roles
for select to authenticated
using (user_id = (select auth.uid()));

create policy platform_roles_select_admin on public.platform_roles
for select to authenticated
using ((select public.has_platform_role('admin', 'super_admin')));

-- audit_log: admin and above read; inserts come only from SECURITY DEFINER functions and jobs.
create policy audit_log_select_admin on public.audit_log
for select to authenticated
using ((select public.has_platform_role('admin', 'super_admin')));

-- feature_flags: everyone reads; admin and above write (clarification c: developers get staging
-- writes with the console's flags page in Stage 9).
create policy feature_flags_select_all on public.feature_flags
for select to anon, authenticated
using (true);

create policy feature_flags_insert_admin on public.feature_flags
for insert to authenticated
with check ((select public.has_platform_role('admin', 'super_admin')));

create policy feature_flags_update_admin on public.feature_flags
for update to authenticated
using ((select public.has_platform_role('admin', 'super_admin')))
with check ((select public.has_platform_role('admin', 'super_admin')));

create policy feature_flags_delete_admin on public.feature_flags
for delete to authenticated
using ((select public.has_platform_role('admin', 'super_admin')));

-- job_runs: developer and above read; only internal jobs (service role) write.
create policy job_runs_select_developer on public.job_runs
for select to authenticated
using ((select public.has_platform_role('developer', 'admin', 'super_admin')));

-- ---------------------------------------------------------------------------------------------
-- Grants (explicit; RLS still applies to anon and authenticated)
-- ---------------------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url, share_attendance_with_friends, share_grades_with_friends, share_with_teachers)
  on public.profiles to authenticated;
grant select on public.platform_roles to authenticated;
grant select on public.audit_log to authenticated;
grant select on public.audit_log_actions to authenticated;
grant select on public.feature_flags to anon, authenticated;
grant insert, update, delete on public.feature_flags to authenticated;
grant select on public.job_runs to authenticated;

-- The service role (server/internal only, SEC-S-011) bypasses RLS but still needs grants.
grant select, insert, update, delete on public.profiles, public.platform_roles, public.feature_flags,
  public.job_runs to service_role;
grant select, insert on public.audit_log to service_role;
grant select on public.audit_log_actions to service_role;
grant usage on sequence public.sync_seq_global to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.has_platform_role(public.platform_role[]) to authenticated, service_role;
grant execute on function public.health() to anon, authenticated, service_role;
