-- Stage 3 TG4: the synced tables timetable_slots and personal_events (6.4) with their part of the
-- sync RPCs (4.4.5, 4.4.6), the checks on home_layout's fields (6.6), and the calendar link: its
-- table ical_tokens (6.5) and the function that hands a feed its rows, ical_feed (CAL-F-010).
-- Plan: docs/stages/stage-03-plan.md, TG4.
--
-- Backward compatible (15.4): a deployed 0.2.x never sends a class or an event, and its pull skips
-- the tables it doesn't know. Every home_layout it can send passes the new check.

-- ---------------------------------------------------------------------------------------------
-- 6.4 timetable_slots: a class of the student's week (5.4). A subject has as many as it needs, and
-- two may overlap (the editor warns).
-- ---------------------------------------------------------------------------------------------
create table public.timetable_slots (
  -- UUID v7 from the device (4.4.3).
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Restrict, like every key of a synced table (4.4.5).
  subject_id uuid not null references public.subjects (id) on delete restrict,
  -- ISO weekday, 1 = Monday to 7 = Sunday.
  weekday smallint not null check (weekday between 1 and 7),
  -- What the clock at the college shows. Whole minutes, because rows travel as HH:MM.
  starts_at time not null check (extract(second from starts_at) = 0),
  -- Postgres takes 24:00 as a time; the device doesn't.
  ends_at time not null check (extract(second from ends_at) = 0 and ends_at < '24:00'),
  room text check (room is null or char_length(room) between 1 and 30),
  -- 4.4.2 row shape.
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  sync_seq bigint not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  -- TT-401.
  check (starts_at < ends_at)
);

create index timetable_slots_user_id_sync_seq_idx on public.timetable_slots (user_id, sync_seq);
create index timetable_slots_subject_id_idx on public.timetable_slots (subject_id);

create trigger timetable_slots_set_sync_seq
before insert or update on public.timetable_slots
for each row execute function public.set_sync_seq();

-- ---------------------------------------------------------------------------------------------
-- 6.4 personal_events: the student's own exams, deadlines, events and days off (CAL-F-002).
-- ---------------------------------------------------------------------------------------------
create table public.personal_events (
  -- UUID v7 from the device (4.4.3).
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The limits keep to days that every part of the app writes as YYYY-MM-DD: no year BC, none of
  -- five digits, no infinity.
  starts_on date not null check (starts_on >= '2000-01-01'),
  ends_on date not null check (ends_on <= '2099-12-31'),
  -- Not classes_start and classes_end: those are the college's to say.
  kind public.calendar_kind not null check (kind in ('holiday', 'exam', 'deadline', 'event')),
  title text not null check (char_length(title) between 1 and 120 and btrim(title) <> ''),
  note text check (note is null or char_length(note) between 1 and 500),
  -- 4.4.2 row shape.
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now(),
  sync_seq bigint not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  -- CAL-411.
  check (ends_on >= starts_on)
);

create index personal_events_user_id_sync_seq_idx on public.personal_events (user_id, sync_seq);

create trigger personal_events_set_sync_seq
before insert or update on public.personal_events
for each row execute function public.set_sync_seq();

-- 6.7: students read their own rows; nobody writes except through sync_push.
alter table public.timetable_slots enable row level security;
alter table public.personal_events enable row level security;

create policy timetable_slots_select_own on public.timetable_slots
for select to authenticated using (user_id = (select auth.uid()));

create policy personal_events_select_own on public.personal_events
for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- The per-table apply helpers (see sync_apply_subject): applied, stale, rejected, or the code of the
-- rule that refuses the change.
-- ---------------------------------------------------------------------------------------------
create function public.sync_apply_timetable_slot(caller uuid, kind text, item jsonb, changed_at timestamptz)
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  row_id uuid := (item ->> 'id')::uuid;
  old_row public.timetable_slots;
  new_row public.timetable_slots;
  written uuid;
begin
  if row_id is null then
    return 'rejected';
  end if;

  select * into old_row from public.timetable_slots where id = row_id for update;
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
      update public.timetable_slots
      set deleted_at = coalesce(deleted_at, now()), client_updated_at = changed_at
      where id = row_id;
    end if;
    return 'applied';
  end if;

  new_row := jsonb_populate_record(old_row, item);

  -- SEC-S-023: the subject must be the caller's. An archived or deleted one is fine, as for a mark:
  -- another device may have done that meanwhile.
  if not exists (
    select 1 from public.subjects where id = new_row.subject_id and user_id = caller
  ) then
    return 'rejected';
  end if;
  if new_row.starts_at >= new_row.ends_at then
    return 'TT-401';
  end if;

  insert into public.timetable_slots as s (
    id, user_id, subject_id, weekday, starts_at, ends_at, room, client_updated_at, deleted_at
  ) values (
    row_id, caller, new_row.subject_id, new_row.weekday, new_row.starts_at, new_row.ends_at,
    new_row.room, changed_at,
    -- The server keeps the time of a deletion; an upsert can only keep or clear it.
    case when new_row.deleted_at is null then null else coalesce(old_row.deleted_at, now()) end
  )
  on conflict (id) do update
  set subject_id = excluded.subject_id,
      weekday = excluded.weekday,
      starts_at = excluded.starts_at,
      ends_at = excluded.ends_at,
      room = excluded.room,
      client_updated_at = excluded.client_updated_at,
      deleted_at = excluded.deleted_at
  -- Another user's push can create the same ID between the read above and this insert.
  where s.user_id = excluded.user_id
  returning id into written;

  return case when written is null then 'rejected' else 'applied' end;
end;
$$;

create function public.sync_apply_personal_event(caller uuid, kind text, item jsonb, changed_at timestamptz)
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  row_id uuid := (item ->> 'id')::uuid;
  old_row public.personal_events;
  new_row public.personal_events;
  written uuid;
begin
  if row_id is null then
    return 'rejected';
  end if;

  select * into old_row from public.personal_events where id = row_id for update;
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
      update public.personal_events
      set deleted_at = coalesce(deleted_at, now()), client_updated_at = changed_at
      where id = row_id;
    end if;
    return 'applied';
  end if;

  new_row := jsonb_populate_record(old_row, item);
  if new_row.ends_on < new_row.starts_on then
    return 'CAL-411';
  end if;

  insert into public.personal_events as e (
    id, user_id, starts_on, ends_on, kind, title, note, client_updated_at, deleted_at
  ) values (
    row_id, caller, new_row.starts_on, new_row.ends_on, new_row.kind, new_row.title, new_row.note,
    changed_at,
    -- The server keeps the time of a deletion; an upsert can only keep or clear it.
    case when new_row.deleted_at is null then null else coalesce(old_row.deleted_at, now()) end
  )
  on conflict (id) do update
  set starts_on = excluded.starts_on,
      ends_on = excluded.ends_on,
      kind = excluded.kind,
      title = excluded.title,
      note = excluded.note,
      client_updated_at = excluded.client_updated_at,
      deleted_at = excluded.deleted_at
  -- Another user's push can create the same ID between the read above and this insert.
  where e.user_id = excluded.user_id
  returning id into written;

  return case when written is null then 'rejected' else 'applied' end;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- sync_apply_op and sync_pull, as in 20261224011617_attendance_marks.sql, with the two tables added.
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
      when 'timetable_slots' then public.sync_apply_timetable_slot(caller, kind, item, changed_at)
      when 'personal_events' then public.sync_apply_personal_event(caller, kind, item, changed_at)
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
    -- Times travel as HH:MM, both ways.
    (select 'timetable_slots', t.sync_seq, to_jsonb(t) || jsonb_build_object(
       'starts_at', to_char(t.starts_at, 'HH24:MI'), 'ends_at', to_char(t.ends_at, 'HH24:MI'))
     from public.timetable_slots t
     where t.user_id = caller and t.sync_seq > since
     order by t.sync_seq limit p_limit)
    union all
    (select 'personal_events', e.sync_seq, to_jsonb(e)
     from public.personal_events e
     where e.user_id = caller and e.sync_seq > since
     order by e.sync_seq limit p_limit)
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
-- 6.6 home_layout's fields, as the app's schema has them (homeLayoutSchema in packages/db): `order`
-- and `hidden` and nothing else, each a list of Home's cards (HOME-F-002) that names none twice.
-- ---------------------------------------------------------------------------------------------
create function public.is_home_layout(layout jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select layout - array['order', 'hidden'] = '{}'::jsonb
    and (
      select bool_and(
        -- `<@` alone would also take one card's name in place of a list.
        case when jsonb_typeof(cards) = 'array' then
          cards <@ '["attendance", "next_class", "focus", "checklist", "board", "reminders", "exams"]'::jsonb
          and (select count(*) = count(distinct card) from jsonb_array_elements(cards) as list (card))
        else false end)
      from (values (layout -> 'order'), (layout -> 'hidden')) as fields (cards)
    );
$$;

-- No screen writes a layout yet, so a stored one that breaks the rule was made by hand through the
-- API: it goes back to the default. Left as it is, it would stop this migration.
update public.user_preferences set home_layout = default where not public.is_home_layout(home_layout);

alter table public.user_preferences
  add constraint user_preferences_home_layout_fields_check check (public.is_home_layout(home_layout));

-- ---------------------------------------------------------------------------------------------
-- 6.5 ical_tokens: a student's calendar link, one each (CAL-F-010, ADR-0011). The app works out the
-- hash (HMAC-SHA256 of the link's token) and writes it here with the student's own session.
-- ---------------------------------------------------------------------------------------------
create table public.ical_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Both are the current link's: a reset starts them again.
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create function public.restart_ical_token()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.last_used_at := null;
  return new;
end;
$$;

create trigger ical_tokens_restart
before update of token_hash on public.ical_tokens
for each row execute function public.restart_ical_token();

-- 6.7: own rows only.
alter table public.ical_tokens enable row level security;

create policy ical_tokens_select_own on public.ical_tokens
for select to authenticated using (user_id = (select auth.uid()));

create policy ical_tokens_insert_own on public.ical_tokens
for insert to authenticated with check (user_id = (select auth.uid()));

create policy ical_tokens_update_own on public.ical_tokens
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy ical_tokens_delete_own on public.ical_tokens
for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- RPC ical_feed(token hash): what a student's calendar feed is made of (CAL-F-010 item 7), for a
-- visitor, since a calendar app can't sign in: the hash is the permission. Null for a hash that
-- nobody has, whether made up, replaced or turned off. One JSON value, because the Data API cuts
-- lists at 1,000 rows:
--   { display_name, college: { id, timezone, weekend_days }, term, subjects, timetable_slots,
--     calendar_events, personal_events }
-- The subjects and classes are the current term's, without archived ones. The events are all that
-- the student can read: which of them count, and which days have classes, is core's rule (5.5), so
-- there is one of it. An event's note stays out (the plan's clarification q).
-- ---------------------------------------------------------------------------------------------
create function public.ical_feed(p_token_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  student uuid;
  feed jsonb;
begin
  update public.ical_tokens set last_used_at = now()
  where token_hash = p_token_hash
  returning user_id into student;
  if student is null then
    return null;
  end if;

  with term as (
    select t.* from public.profiles p
    join public.terms t on t.id = p.current_term_id and t.status = 'published'
    where p.id = student
  ), taught as (
    -- With what a subject's short name is made of (5.2).
    select s.id, s.name, s.type, c.short_name as course_short_name, c.type as course_type
    from public.subjects s
    join term on term.id = s.term_id
    left join public.courses c on c.id = s.course_id
    where s.user_id = student and s.archived_at is null and s.deleted_at is null
  )
  select jsonb_build_object(
    'display_name', p.display_name,
    'college', (
      select jsonb_build_object('id', i.id, 'timezone', i.timezone, 'weekend_days', i.weekend_days)
      from public.institutions i where i.id = p.institution_id
    ),
    'term', (
      select jsonb_build_object(
        'programme_id', programme_id, 'session', session, 'semester_number', semester_number,
        'starts_on', starts_on, 'ends_on', ends_on)
      from term
    ),
    'subjects', (
      select coalesce(jsonb_agg(to_jsonb(taught) order by name, id), '[]'::jsonb) from taught
    ),
    'timetable_slots', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', t.id, 'subject_id', t.subject_id, 'weekday', t.weekday,
          'starts_at', to_char(t.starts_at, 'HH24:MI'), 'ends_at', to_char(t.ends_at, 'HH24:MI'),
          'room', t.room)
        order by t.weekday, t.starts_at, t.ends_at, t.id), '[]'::jsonb)
      from public.timetable_slots t join taught on taught.id = t.subject_id
      where t.user_id = student and t.deleted_at is null
    ),
    'calendar_events', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', e.id, 'institution_id', e.institution_id, 'programme_id', e.programme_id,
          'session', e.session, 'semesters', e.semesters, 'starts_on', e.starts_on,
          'ends_on', e.ends_on, 'kind', e.kind, 'title', e.title, 'status', e.status)
        order by e.starts_on, e.id), '[]'::jsonb)
      from public.calendar_events e
      where e.institution_id = p.institution_id and e.status = 'published'
    ),
    'personal_events', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'id', e.id, 'starts_on', e.starts_on, 'ends_on', e.ends_on, 'kind', e.kind,
          'title', e.title)
        order by e.starts_on, e.id), '[]'::jsonb)
      from public.personal_events e
      where e.user_id = student and e.deleted_at is null
    )
  )
  into feed
  from public.profiles p
  where p.id = student;

  return feed;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Grants (explicit; RLS decides the rows). The replaced functions keep theirs.
-- ---------------------------------------------------------------------------------------------
grant select on public.timetable_slots, public.personal_events to authenticated;

-- The hash is written, never read back: it is all that ical_feed asks for, so a stolen session can't
-- take the student's link with it.
grant select (user_id, created_at, last_used_at), insert (user_id, token_hash), update (token_hash), delete
  on public.ical_tokens to authenticated;

revoke execute on function public.sync_apply_timetable_slot(uuid, text, jsonb, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.sync_apply_personal_event(uuid, text, jsonb, timestamptz) from public, anon, authenticated, service_role;
revoke execute on function public.is_home_layout(jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.restart_ical_token() from public, anon, authenticated, service_role;
revoke execute on function public.ical_feed(text) from public, authenticated, service_role;
grant execute on function public.ical_feed(text) to anon;
