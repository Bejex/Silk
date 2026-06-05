-- 46_calendar_events.sql
-- Calendar feature backend. The Calendar surfaces three kinds of items on a time-grid:
--   * meetings   -> already modelled (public.meeting + meeting_participant, see 26/27)
--   * deadlines  -> already modelled (task.due_date / task.start_date, see 6/44)
--   * focus blocks + standalone reminders -> NEW, this table.
--
-- A focus block is "time I've reserved to work on a task" (optionally linked to a task);
-- a reminder is a standalone nudge. Both are strictly OWNER-scoped — you only ever see and
-- manage your own calendar_event rows (RLS below). org_id/owner_id are stamped by a BEFORE
-- trigger so the client never sets them (least privilege).
--
-- Plus two SECURITY DEFINER RPCs:
--   * busy_intervals() — the availability overlay: returns busy time ranges (NO titles) for a
--     set of org teammates, unioning their meetings + focus blocks. Definer so it can read
--     across owners, but it only ever exposes start/end (busy/free), never event contents.
--   * fire_reminder() — lets the client-side reminder watcher persist a fired reminder into
--     the bell (clients cannot INSERT notifications directly; there is no INSERT policy).
--
-- Additive + non-destructive: new enum + table + helpers only.

-- Postgres (runs):

create type public.calendar_event_kind as enum ('focus', 'reminder');

create table public.calendar_event (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organization(id) on delete cascade,
  owner_id         uuid not null references public.profile(id)      on delete cascade,
  kind             public.calendar_event_kind not null,
  title            text not null,
  task_id          uuid references public.task(id) on delete set null,  -- focus block may link a task
  starts_at        timestamptz not null,
  ends_at          timestamptz,                                          -- null for a point-in-time reminder
  reminder_offsets int[] not null default '{}',                         -- minutes-before-start to fire reminders
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index calendar_event_owner_start_idx on public.calendar_event (owner_id, starts_at);
create index calendar_event_task_idx        on public.calendar_event (task_id);

create trigger calendar_event_set_updated_at before update on public.calendar_event
  for each row execute function public.set_updated_at();

-- Stamp identity columns from the session (definer; runs before the RLS WITH CHECK below, so
-- the client passes only kind/title/task_id/starts_at/ends_at/reminder_offsets).
create or replace function public.calendar_event_stamp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.owner_id := public.current_profile_id();
  new.org_id   := public.current_org_id();
  return new;
end$$;

create trigger calendar_event_stamp_t before insert on public.calendar_event
  for each row execute function public.calendar_event_stamp();

-- ---- RLS: strictly owner-only (read/insert/update/delete) ----
alter table public.calendar_event enable row level security;

create policy calendar_event_select on public.calendar_event for select to authenticated
  using (owner_id = public.current_profile_id());

create policy calendar_event_insert on public.calendar_event for insert to authenticated
  with check (org_id = public.current_org_id() and owner_id = public.current_profile_id());

create policy calendar_event_update on public.calendar_event for update to authenticated
  using      (owner_id = public.current_profile_id())
  with check (owner_id = public.current_profile_id());

create policy calendar_event_delete on public.calendar_event for delete to authenticated
  using (owner_id = public.current_profile_id());

-- ---- availability overlay: busy ranges for org teammates (busy/free only, no titles) ----
create or replace function public.busy_intervals(
  p_profile_ids uuid[],
  p_from        timestamptz,
  p_to          timestamptz
)
returns table(profile_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  -- meetings the person participates in (scheduled or live), clipped to the requested window
  select mp.profile_id,
         m.scheduled_start as starts_at,
         coalesce(m.scheduled_end, m.scheduled_start + interval '30 minutes') as ends_at
  from public.meeting m
  join public.meeting_participant mp on mp.meeting_id = m.id
  join public.profile pr on pr.id = mp.profile_id and pr.org_id = public.current_org_id()
  where mp.profile_id = any(p_profile_ids)
    and m.status in ('scheduled', 'live')
    and mp.invite_status in ('accepted', 'admitted', 'invited')
    and m.scheduled_start is not null
    and m.scheduled_start < p_to
    and coalesce(m.scheduled_end, m.scheduled_start + interval '30 minutes') >= p_from
  union all
  -- focus blocks the person has reserved
  select ce.owner_id as profile_id,
         ce.starts_at,
         coalesce(ce.ends_at, ce.starts_at + interval '30 minutes') as ends_at
  from public.calendar_event ce
  join public.profile pr on pr.id = ce.owner_id and pr.org_id = public.current_org_id()
  where ce.owner_id = any(p_profile_ids)
    and ce.kind = 'focus'
    and ce.starts_at < p_to
    and coalesce(ce.ends_at, ce.starts_at + interval '30 minutes') >= p_from;
$$;
revoke all on function public.busy_intervals(uuid[], timestamptz, timestamptz) from public, anon;
grant execute on function public.busy_intervals(uuid[], timestamptz, timestamptz) to authenticated;

-- ---- fire a reminder into the caller's own bell (idempotent within 12h) ----
create or replace function public.fire_reminder(
  p_title    text,
  p_body     text,
  p_scope    public.activity_scope,
  p_scope_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id  uuid;
  v_me  uuid := public.current_profile_id();
  v_org uuid := public.current_org_id();
begin
  if v_me is null then
    return null;
  end if;
  -- de-dup: don't re-fire the same reminder copy for the same scope within 12 hours
  if exists (
    select 1 from public.notification
    where recipient_id = v_me
      and type = 'reminder'
      and body = p_body
      and scope_id is not distinct from p_scope_id
      and created_at > now() - interval '12 hours'
  ) then
    return null;
  end if;
  insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
    values (v_org, v_me, null, 'reminder', p_scope, p_scope_id, p_body, false)
    returning id into v_id;
  return v_id;
end$$;
revoke all on function public.fire_reminder(text, text, public.activity_scope, uuid) from public, anon;
grant execute on function public.fire_reminder(text, text, public.activity_scope, uuid) to authenticated;

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- CREATE TABLE calendar_event (
--   id UUID, org_id UUID, owner_id UUID,
--   kind Enum8('focus'=1,'reminder'=2), title String, task_id Nullable(UUID),
--   starts_at DateTime64(3), ends_at Nullable(DateTime64(3)),
--   reminder_offsets Array(Int32) DEFAULT [], created_at DateTime64(3) DEFAULT now64(),
--   updated_at DateTime64(3) DEFAULT now64()
-- ) ENGINE = MergeTree ORDER BY (owner_id, starts_at);
-- (RLS, triggers, and the busy_intervals/fire_reminder RPCs have no ClickHouse equivalent.)

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.fire_reminder(text, text, public.activity_scope, uuid);
   drop function if exists public.busy_intervals(uuid[], timestamptz, timestamptz);
   drop policy if exists calendar_event_delete on public.calendar_event;
   drop policy if exists calendar_event_update on public.calendar_event;
   drop policy if exists calendar_event_insert on public.calendar_event;
   drop policy if exists calendar_event_select on public.calendar_event;
   drop trigger if exists calendar_event_stamp_t on public.calendar_event;
   drop function if exists public.calendar_event_stamp();
   drop table if exists public.calendar_event;
   drop type if exists public.calendar_event_kind; */
