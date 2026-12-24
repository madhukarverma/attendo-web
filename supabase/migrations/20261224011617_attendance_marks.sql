-- Stage 2 TG3: attendance_marks (6.4), its access rule and indexes (6.7, 6.8), and its part of the
-- sync RPCs (4.4.5, 4.4.6), with the checks the Owner chose in decision D2.
-- Plan: docs/stages/stage-02-plan.md, TG3 and D2.
--
-- Backward compatible (15.4): a deployed 0.1.1 never sends a mark, and its pull skips a table it
-- doesn't know.

-- ---------------------------------------------------------------------------------------------
-- 4.4.3: the ID of a row with a natural key is UUID v5 of the key's text, in one namespace for
-- the whole app. The device works it out the same way (packages/core/src/ids.ts).
-- RFC 9562, 5.5: SHA-1 of the namespace and the key, cut to 16 bytes, with the version (5) and
-- the variant written in.
-- ---------------------------------------------------------------------------------------------
create function public.natural_key_id(key text)
returns uuid
language sql
immutable
strict
set search_path = public
as $$
  select encode(
    set_byte(set_byte(hash, 6, (get_byte(hash, 6) & 15) | 80), 8, (get_byte(hash, 8) & 63) | 128),
    'hex')::uuid
  from (
    select substring(
      extensions.digest(
        uuid_send('6f9619ff-8b86-4d11-b42d-00c04fc964ff') || convert_to(key, 'UTF8'), 'sha1')
      from 1 for 16) as hash
  ) as sha1;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6.4 attendance_marks: one row per student, subject and day. Clearing a mark deletes it softly,
-- and marking the day again brings the same row back (4.4.3).
-- ---------------------------------------------------------------------------------------------
create table public.attendance_marks (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Restrict, like every key of a synced table (4.4.5).
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- The limit keeps out dates such as 15 Sep 2026 BC, which to_char writes like the real day when
  -- sync_apply_attendance_mark compares the ID.
  date date not null check (date >= '2000-01-01'),
  status public.mark_status not null,
  -- 2 is a double class.
  sessions smallint not null default 1 check (sessions in (1, 2)),
  -- 4.4.2 row shape.
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  sync_seq bigint not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  -- 5.1: "No class" always stores 1 session.
  check (status <> 'cancelled' or sessions = 1)
);

create unique index attendance_marks_user_id_subject_id_date_idx
on public.attendance_marks (user_id, subject_id, date) where deleted_at is null;
create index attendance_marks_user_id_sync_seq_idx on public.attendance_marks (user_id, sync_seq);
create index attendance_marks_subject_id_idx on public.attendance_marks (subject_id);

create trigger attendance_marks_set_sync_seq
before insert or update on public.attendance_marks
for each row execute function public.set_sync_seq();

-- 6.7: students read their own marks; nobody writes except through sync_push.
alter table public.attendance_marks enable row level security;

create policy attendance_marks_select_own on public.attendance_marks
for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- The per-table apply helper (see sync_apply_subject): applied, stale, rejected or, new here, the
-- code of the rule that refuses the change.
-- ---------------------------------------------------------------------------------------------
create function public.sync_apply_attendance_mark(caller uuid, kind text, item jsonb, changed_at timestamptz)
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  row_id uuid := (item ->> 'id')::uuid;
  old_row public.attendance_marks;
  new_row public.attendance_marks;
  college_today date;
begin
  if row_id is null then
    return 'rejected';
  end if;

  select * into old_row from public.attendance_marks where id = row_id for update;
  if found then
    if old_row.user_id <> caller then
      return 'rejected';
    end if;
    if changed_at < old_row.client_updated_at then
      return 'stale';
    end if;
  end if;

  if kind = 'delete' then
    if old_row.id is not null then
      update public.attendance_marks
      set deleted_at = coalesce(deleted_at, now()), client_updated_at = changed_at
      where id = row_id;
    end if;
    return 'applied';
  end if;

  new_row := jsonb_populate_record(old_row, item);

  -- D2: the ID must be the one 4.4.3 gives this student, subject and day. So nobody can take
  -- another student's ID first, and a stored mark can't move to another subject or day.
  if row_id is distinct from public.natural_key_id(
    caller::text || '|' || new_row.subject_id::text || '|' || to_char(new_row.date, 'YYYY-MM-DD')
  ) then
    return 'rejected';
  end if;

  -- SEC-S-023: the subject must be the caller's. An archived or deleted one is fine: the mark may
  -- have been made offline before another device did that, and would otherwise be refused for good.
  if not exists (
    select 1 from public.subjects where id = new_row.subject_id and user_id = caller
  ) then
    return 'rejected';
  end if;

  -- D2: no mark later than tomorrow in the college's time zone. The day of slack covers midnight
  -- and a device clock that is a little off. Clearing a mark is never refused for its date.
  select (now() at time zone coalesce(i.timezone, 'UTC'))::date into college_today
  from public.profiles p left join public.institutions i on i.id = p.institution_id
  where p.id = caller;
  if new_row.deleted_at is null and new_row.date > college_today + 1 then
    return 'ATT-301';
  end if;

  insert into public.attendance_marks (
    id, user_id, subject_id, date, status, sessions, client_updated_at, deleted_at
  ) values (
    row_id, caller, new_row.subject_id, new_row.date, new_row.status,
    coalesce(new_row.sessions, 1), changed_at,
    -- The server keeps the time of a deletion; an upsert can only keep or clear it.
    case when new_row.deleted_at is null then null else coalesce(old_row.deleted_at, now()) end
  )
  -- The ID fixes the student, the subject and the day, so only the rest can differ.
  on conflict (id) do update
  set status = excluded.status,
      sessions = excluded.sessions,
      client_updated_at = excluded.client_updated_at,
      deleted_at = excluded.deleted_at;

  return 'applied';
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- sync_apply_op and sync_pull, as in 20261212044134_sync.sql, with marks added. A refused op now
-- carries the code its helper gives, and SYNC-203 when it gives none.
-- ---------------------------------------------------------------------------------------------
create or replace function public.sync_apply_op(caller uuid, op jsonb)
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
  refusal text := 'SYNC-203';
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
      when 'attendance_marks' then public.sync_apply_attendance_mark(caller, kind, item, changed_at)
      when 'user_preferences' then public.sync_apply_user_preferences(caller, kind, item, changed_at)
      else 'rejected'
    end;
    if outcome not in ('applied', 'stale') then
      refusal := case outcome when 'rejected' then refusal else outcome end;
      raise exception 'op refused' using errcode = 'P0001';
    end if;

    insert into public.sync_applied_ops (op_id, user_id) values (this_op, caller);
  exception when others then
    -- A refused op, a bad value, a broken check or a foreign key: this op is undone and reported.
    return jsonb_build_object('opId', this_op, 'status', 'rejected', 'code', refusal);
  end;

  return jsonb_build_object('opId', this_op, 'status', outcome);
end;
$$;

create or replace function public.sync_pull(p_since_seq bigint default 0, p_limit integer default 500)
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
    (select 'attendance_marks', m.sync_seq, to_jsonb(m)
     from public.attendance_marks m
     where m.user_id = caller and m.sync_seq > since
     order by m.sync_seq limit p_limit)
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
-- Grants (explicit; RLS decides the rows). The replaced functions keep theirs.
-- ---------------------------------------------------------------------------------------------
grant select on public.attendance_marks to authenticated;

revoke execute on function public.natural_key_id(text) from public, anon, authenticated, service_role;
revoke execute on function public.sync_apply_attendance_mark(uuid, text, jsonb, timestamptz) from public, anon, authenticated, service_role;
