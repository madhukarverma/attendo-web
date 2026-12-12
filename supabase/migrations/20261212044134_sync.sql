-- Stage 1 TG5: the first synced tables (6.4 subjects, 6.1 user_preferences with D3's theme
-- default), the op log sync_applied_ops (6.5), the sync RPCs sync_push and sync_pull (4.4.5,
-- 4.4.6), complete_onboarding (ONB-F-005 with D4) and purge_sync_applied_ops (PRV-P-007).
-- Plan: docs/stages/stage-01-plan.md, TG5.
--
-- Personal tables get a select policy on the owner's rows and no write grant for authenticated
-- (6.7): every write goes through sync_push, which takes a per-user advisory lock first, so one
-- user's sync_seq values become visible in order and a pull never skips a row (4.4.5). Rows travel
-- as JSON objects keyed by column name, the shape sync_pull returns. Later stages add their
-- tables to the per-table allow-list in sync_apply_op and sync_pull.

-- ---------------------------------------------------------------------------------------------
-- 6.4 subjects
-- ---------------------------------------------------------------------------------------------
create table public.subjects (
  -- UUID v7 from the device (4.4.3).
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Restrict, like the pack's own keys: a cascade would change the row outside sync_push and its
  -- per-user lock, so its sync_seq could land behind a device's cursor (4.4.5). Removing a linked
  -- term or course first unlinks its subjects through sync_push (Stage 9 console).
  term_id uuid references public.terms (id) on delete restrict,
  course_id uuid references public.courses (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80 and btrim(name) <> ''),
  code text check (code is null or char_length(code) between 1 and 12),
  type text not null default 'theory' check (type in ('theory', 'lab', 'other')),
  target_percent smallint not null check (target_percent between 1 and 100),
  lecture_hours smallint check (lecture_hours between 0 and 200),
  credits numeric(3, 1) check (credits >= 0),
  color_index smallint not null check (color_index between 0 and 7),
  archived_at timestamptz,
  -- 4.4.2 row shape.
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  sync_seq bigint not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index subjects_user_id_sync_seq_idx on public.subjects (user_id, sync_seq);
create index subjects_user_id_term_id_idx on public.subjects (user_id, term_id);
create index subjects_term_id_idx on public.subjects (term_id);
create index subjects_course_id_idx on public.subjects (course_id);

create trigger subjects_set_sync_seq
before insert or update on public.subjects
for each row execute function public.set_sync_seq();

-- ---------------------------------------------------------------------------------------------
-- 6.1 user_preferences (synced; the row appears with the first change, clarification i)
-- ---------------------------------------------------------------------------------------------
create table public.user_preferences (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- D3: "Match device" is the default (8.12). Stage 9 adds its themes and fonts.
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  font text not null default 'system' check (font in ('system')),
  motion_mode text not null default 'apple' check (motion_mode in ('apple', 'none')),
  -- 6.6 shapes. Their fields are checked by the screens that edit them (Stages 5, 6 and 2).
  notification_prefs jsonb not null default
    '{"reminders": true, "class_start": {"enabled": false, "minutes_before": 10}, "group_changes": true, "announcements": true, "friend_requests": true, "quiet_hours": {"enabled": true, "from": "22:00", "to": "07:00"}}'
    check (jsonb_typeof(notification_prefs) = 'object' and octet_length(notification_prefs::text) <= 2000),
  focus_settings jsonb not null default
    '{"focus": 25, "short": 5, "long": 15, "long_every": 4, "auto_start_breaks": false}'
    check (jsonb_typeof(focus_settings) = 'object' and octet_length(focus_settings::text) <= 2000),
  home_layout jsonb not null default
    '{"order": ["attendance", "next_class", "focus", "checklist", "board", "reminders", "exams"], "hidden": []}'
    check (jsonb_typeof(home_layout) = 'object' and octet_length(home_layout::text) <= 2000),
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  sync_seq bigint not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  -- 4.4.3: one row per user, keyed by the user.
  check (id = user_id)
);

create index user_preferences_user_id_sync_seq_idx on public.user_preferences (user_id, sync_seq);

create trigger user_preferences_set_sync_seq
before insert or update on public.user_preferences
for each row execute function public.set_sync_seq();

-- ---------------------------------------------------------------------------------------------
-- 6.5 sync_applied_ops: the ops sync_push has seen, so a retried push changes nothing.
-- RLS on and no policy: only sync_push and the purge read or write it (6.7).
-- ---------------------------------------------------------------------------------------------
create table public.sync_applied_ops (
  op_id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  applied_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index sync_applied_ops_user_id_idx on public.sync_applied_ops (user_id);
create index sync_applied_ops_applied_at_idx on public.sync_applied_ops (applied_at);

-- ---------------------------------------------------------------------------------------------
-- RLS (6.7): owners read their own rows; nobody writes except through sync_push.
-- ---------------------------------------------------------------------------------------------
alter table public.subjects enable row level security;
alter table public.user_preferences enable row level security;
alter table public.sync_applied_ops enable row level security;

create policy subjects_select_own on public.subjects
for select to authenticated using (user_id = (select auth.uid()));

create policy user_preferences_select_own on public.user_preferences
for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Per-table apply helpers, called only by sync_apply_op inside sync_push (never through the API).
-- Each one gets the caller, the op kind, the row and the clamped client_updated_at, and answers
-- applied, stale or rejected. Keys missing from the row keep the stored value, so a partial row
-- changes only what it names; a new row gets the table's defaults.
-- ---------------------------------------------------------------------------------------------
create function public.sync_apply_subject(caller uuid, kind text, item jsonb, changed_at timestamptz)
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  row_id uuid := (item ->> 'id')::uuid;
  old_row public.subjects;
  new_row public.subjects;
  caller_programme uuid;
  written uuid;
begin
  if row_id is null then
    return 'rejected';
  end if;

  select * into old_row from public.subjects where id = row_id for update;
  if found then
    -- Someone else's row: refused, and nothing about it is revealed (SEC-S-023).
    if old_row.user_id <> caller then
      return 'rejected';
    end if;
    -- 4.4.5 last writer wins; an older change is reported, not an error.
    if changed_at < old_row.client_updated_at then
      return 'stale';
    end if;
  end if;

  if kind = 'delete' then
    -- A row that never reached the server has nothing to delete.
    if old_row.id is not null then
      update public.subjects
      set deleted_at = coalesce(deleted_at, now()), client_updated_at = changed_at
      where id = row_id;
    end if;
    return 'applied';
  end if;

  new_row := jsonb_populate_record(old_row, item);

  -- SEC-S-023: a new or changed link must point at the caller's own programme. A link that was
  -- checked when it was saved stays valid, so a student who changes programme can still edit or
  -- archive older subjects.
  if new_row.term_id is distinct from old_row.term_id
     or new_row.course_id is distinct from old_row.course_id then
    select programme_id into caller_programme from public.profiles where id = caller;
  end if;
  if new_row.term_id is not null and new_row.term_id is distinct from old_row.term_id
     and not exists (
       select 1 from public.terms
       where id = new_row.term_id and programme_id = caller_programme and status = 'published'
     ) then
    return 'rejected';
  end if;
  if new_row.course_id is not null and new_row.course_id is distinct from old_row.course_id
     and not exists (
       select 1 from public.courses where id = new_row.course_id and programme_id = caller_programme
     ) then
    return 'rejected';
  end if;

  insert into public.subjects as s (
    id, user_id, term_id, course_id, name, code, type, target_percent, lecture_hours, credits,
    color_index, archived_at, client_updated_at, deleted_at
  ) values (
    row_id, caller, new_row.term_id, new_row.course_id, new_row.name, new_row.code,
    coalesce(new_row.type, 'theory'), new_row.target_percent, new_row.lecture_hours,
    new_row.credits, new_row.color_index, new_row.archived_at, changed_at,
    -- The server keeps the time of a deletion; an upsert can only keep or clear it.
    case when new_row.deleted_at is null then null else coalesce(old_row.deleted_at, now()) end
  )
  on conflict (id) do update
  set term_id = excluded.term_id,
      course_id = excluded.course_id,
      name = excluded.name,
      code = excluded.code,
      type = excluded.type,
      target_percent = excluded.target_percent,
      lecture_hours = excluded.lecture_hours,
      credits = excluded.credits,
      color_index = excluded.color_index,
      archived_at = excluded.archived_at,
      client_updated_at = excluded.client_updated_at,
      deleted_at = excluded.deleted_at
  -- Another user's push can create the same ID between the read above and this insert.
  where s.user_id = excluded.user_id
  returning id into written;

  return case when written is null then 'rejected' else 'applied' end;
end;
$$;

create function public.sync_apply_user_preferences(caller uuid, kind text, item jsonb, changed_at timestamptz)
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  old_row public.user_preferences;
  new_row public.user_preferences;
begin
  -- 4.4.3: the row's ID is the user's ID.
  if (item ->> 'id')::uuid is distinct from caller then
    return 'rejected';
  end if;

  select * into old_row from public.user_preferences where id = caller for update;
  if found and changed_at < old_row.client_updated_at then
    return 'stale';
  end if;

  if kind = 'delete' then
    if old_row.id is not null then
      update public.user_preferences
      set deleted_at = coalesce(deleted_at, now()), client_updated_at = changed_at
      where id = caller;
    end if;
    return 'applied';
  end if;

  -- The first change starts from the column defaults (clarification i).
  if old_row.id is null then
    insert into public.user_preferences (id, user_id, client_updated_at)
    values (caller, caller, changed_at)
    returning * into old_row;
  end if;

  new_row := jsonb_populate_record(old_row, item);

  update public.user_preferences
  set theme = new_row.theme,
      font = new_row.font,
      motion_mode = new_row.motion_mode,
      notification_prefs = new_row.notification_prefs,
      focus_settings = new_row.focus_settings,
      home_layout = new_row.home_layout,
      client_updated_at = changed_at,
      deleted_at = case when new_row.deleted_at is null then null else coalesce(old_row.deleted_at, now()) end
  where id = caller;

  return 'applied';
end;
$$;

-- One op of a push: { opId, table, op: "upsert" | "delete", row } (4.4.4). Each op runs in its own
-- subtransaction, so a refused op leaves no trace and the rest of the push still applies.
create function public.sync_apply_op(caller uuid, op jsonb)
returns jsonb
language plpgsql
volatile
set search_path = public
as $$
declare
  this_op uuid;
  kind text;
  item jsonb;
  changed_at timestamptz;
  seen_by uuid;
  outcome text;
begin
  begin
    this_op := (op ->> 'opId')::uuid;
  exception when invalid_text_representation then
    this_op := null;
  end;
  if this_op is null then
    return jsonb_build_object('opId', op -> 'opId', 'status', 'rejected', 'code', 'SYNC-203');
  end if;

  -- Seen before: the caller's own retry is done already; another user's op ID is refused.
  select user_id into seen_by from public.sync_applied_ops where op_id = this_op;
  if found then
    if seen_by = caller then
      return jsonb_build_object('opId', this_op, 'status', 'applied');
    end if;
    return jsonb_build_object('opId', this_op, 'status', 'rejected', 'code', 'SYNC-203');
  end if;

  begin
    kind := op ->> 'op';
    item := op -> 'row';
    if kind is null or kind not in ('upsert', 'delete') or jsonb_typeof(item) is distinct from 'object' then
      raise exception 'malformed op' using errcode = 'P0001';
    end if;

    -- 4.4.5: the row must belong to the caller (SYNC-203 otherwise).
    if (item ->> 'user_id')::uuid is distinct from caller then
      raise exception 'row belongs to another user' using errcode = 'P0001';
    end if;

    changed_at := (item ->> 'client_updated_at')::timestamptz;
    if changed_at is null then
      raise exception 'client_updated_at is missing' using errcode = 'P0001';
    end if;
    -- 4.4.5: a device clock far ahead can't win every conflict.
    if changed_at > now() + interval '5 minutes' then
      changed_at := now();
    end if;

    outcome := case op ->> 'table'
      when 'subjects' then public.sync_apply_subject(caller, kind, item, changed_at)
      when 'user_preferences' then public.sync_apply_user_preferences(caller, kind, item, changed_at)
      else 'rejected'
    end;
    if outcome = 'rejected' then
      raise exception 'op refused' using errcode = 'P0001';
    end if;

    insert into public.sync_applied_ops (op_id, user_id) values (this_op, caller);
  exception when others then
    -- A refused op, a bad value, a broken check or a foreign key: this op is undone and reported.
    return jsonb_build_object('opId', this_op, 'status', 'rejected', 'code', 'SYNC-203');
  end;

  return jsonb_build_object('opId', this_op, 'status', outcome);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPC sync_push(ops): 4.4.5. Returns [{ opId, status: applied | stale | rejected, code? }], one
-- entry per op, in order. Errors: 42501 not signed in; 22023 not an array, or more than 100 ops
-- (SEC-S-018).
-- ---------------------------------------------------------------------------------------------
create function public.sync_push(ops jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
  op jsonb;
  results jsonb := '[]'::jsonb;
begin
  -- 4.4.5: serialise this user's pushes before anything else (strict: no lock without a user).
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));

  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if jsonb_typeof(ops) is distinct from 'array' then
    raise exception 'ops must be an array' using errcode = '22023';
  end if;
  if jsonb_array_length(ops) > 100 then
    raise exception 'at most 100 ops per push' using errcode = '22023';
  end if;

  for op in select value from jsonb_array_elements(ops) loop
    results := results || jsonb_build_array(public.sync_apply_op(caller, op));
  end loop;
  return results;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPC sync_pull(since_seq, limit): 4.4.6. The caller's rows from every synced table with
-- sync_seq > p_since_seq, deleted rows included, oldest first, at most p_limit (1 to 500,
-- SEC-S-018). Returns { rows: [{ table, row }], max_seq }, where max_seq is the cursor for the
-- next call (p_since_seq when nothing is new). A full page means there may be more. Runs as the
-- caller, so RLS applies as well. Errors: 42501 not signed in; 22023 a limit outside 1 to 500.
-- ---------------------------------------------------------------------------------------------
create function public.sync_pull(p_since_seq bigint default 0, p_limit integer default 500)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
  since bigint := coalesce(p_since_seq, 0);
  page jsonb;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 500 then
    raise exception 'limit must be from 1 to 500' using errcode = '22023';
  end if;

  with candidates as (
    (select 'subjects' as tbl, s.sync_seq as seq, to_jsonb(s) as item
     from public.subjects s
     where s.user_id = caller and s.sync_seq > since
     order by s.sync_seq limit p_limit)
    union all
    (select 'user_preferences', p.sync_seq, to_jsonb(p)
     from public.user_preferences p
     where p.user_id = caller and p.sync_seq > since
     order by p.sync_seq limit p_limit)
  ), chosen as (
    select tbl, seq, item from candidates order by seq limit p_limit
  )
  select jsonb_build_object(
    'rows', coalesce(jsonb_agg(jsonb_build_object('table', tbl, 'row', item) order by seq), '[]'::jsonb),
    'max_seq', coalesce(max(seq), since)
  )
  into page
  from chosen;

  return page;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- RPC complete_onboarding(): ONB-F-005 with D4. Needs a term and at least one live subject in
-- it, then sets onboarded_at. Calling it again returns the first time unchanged.
-- Errors: 42501 not signed in; 22023 no term yet, or no subject in it.
-- ---------------------------------------------------------------------------------------------
create function public.complete_onboarding()
returns timestamptz
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  caller uuid := (select auth.uid());
  term uuid;
  done_at timestamptz;
begin
  if caller is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select current_term_id, onboarded_at into term, done_at
  from public.profiles where id = caller for update;
  if not found then
    raise exception 'no profile for the caller' using errcode = '42501';
  end if;
  if done_at is not null then
    return done_at;
  end if;

  if term is null then
    raise exception 'choose a term first' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.subjects
    where user_id = caller and term_id = term and deleted_at is null and archived_at is null
  ) then
    raise exception 'add at least one subject for the term' using errcode = '22023';
  end if;

  update public.profiles set onboarded_at = now() where id = caller returning onboarded_at into done_at;
  return done_at;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- purge_sync_applied_ops(): PRV-P-007, ops older than 30 days. For the daily internal job, which
-- calls it with the service role. Returns how many rows it removed. Error: 42501 any other caller.
-- ---------------------------------------------------------------------------------------------
create function public.purge_sync_applied_ops()
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  if (select auth.jwt() ->> 'role') is distinct from 'service_role' then
    raise exception 'internal jobs only' using errcode = '42501';
  end if;

  delete from public.sync_applied_ops where applied_at < now() - interval '30 days';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Grants (explicit; RLS decides the rows). No write grant on personal tables for anyone but the
-- functions' owner, and none at all on sync_applied_ops (6.7). The service role gets its reads
-- with the internal job that needs them (Stage 5).
-- ---------------------------------------------------------------------------------------------
grant select on public.subjects, public.user_preferences to authenticated;

revoke execute on function public.sync_apply_subject(uuid, text, jsonb, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.sync_apply_user_preferences(uuid, text, jsonb, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.sync_apply_op(uuid, jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.sync_push(jsonb) from public, anon;
revoke execute on function public.sync_pull(bigint, integer) from public, anon;
revoke execute on function public.complete_onboarding() from public, anon;
revoke execute on function public.purge_sync_applied_ops() from public, anon, authenticated;
grant execute on function public.sync_push(jsonb) to authenticated;
grant execute on function public.sync_pull(bigint, integer) to authenticated;
grant execute on function public.complete_onboarding() to authenticated;
grant execute on function public.purge_sync_applied_ops() to service_role;
