-- 26_meetings.sql
-- Meetings: P2P video huddles (started instantly from a chat channel / DM) and scheduled
-- meetings (optionally project-linked, optionally invitee-gated). Media is P2P mesh WebRTC
-- driven entirely client-side — signaling rides Supabase Realtime Broadcast on a per-meeting
-- `room_name`; there is NO server-side media, recording, or SFU here. This file is schema +
-- access helpers + the transactional RPCs the screens call. The notify/activity/realtime
-- wiring lands in 27.
--
-- Access model (mirrors the chat visibility model from 25): you can access a meeting if you
-- are a participant, OR you can read the conversation it was started from, OR you can read the
-- project it's linked to, OR you are governance (admin/shareholder). Lobby is opt-in
-- (require_lobby): non-host joiners land in 'waiting' until a host admits them.

-- Postgres (runs):

-- ---- meeting: one row per huddle / scheduled meeting ----
create table public.meeting (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organization(id) on delete cascade,
  kind            public.meeting_kind   not null,
  status          public.meeting_status not null default 'scheduled',
  conversation_id uuid references public.conversation(id) on delete set null,  -- the channel/DM a huddle was started from; null for standalone scheduled
  project_id      uuid references public.project(id)      on delete set null,  -- optional explicit project link
  title           text,
  agenda          text,
  room_name       text not null default gen_random_uuid()::text,               -- per-meeting Realtime signaling room id
  require_lobby   boolean not null default false,
  scheduled_start timestamptz,
  scheduled_end   timestamptz,
  started_at      timestamptz,
  ended_at        timestamptz,
  notes           text,
  created_by      uuid references public.profile(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.meeting enable row level security;
create index meeting_org_status_idx   on public.meeting(org_id, status);
create index meeting_conversation_idx on public.meeting(conversation_id);
create index meeting_project_idx      on public.meeting(project_id);
create index meeting_sched_idx        on public.meeting(scheduled_start);
create trigger meeting_set_updated_at before update on public.meeting
  for each row execute function public.set_updated_at();

-- ---- meeting_participant: who's invited / present, their role + lobby state ----
create table public.meeting_participant (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organization(id) on delete cascade,
  meeting_id    uuid not null references public.meeting(id)      on delete cascade,
  profile_id    uuid not null references public.profile(id)      on delete cascade,
  role          public.meeting_role          not null default 'participant',
  invite_status public.meeting_invite_status not null default 'invited',
  joined_at     timestamptz,
  left_at       timestamptz,
  created_at    timestamptz not null default now(),
  constraint meeting_participant_unique unique (meeting_id, profile_id)
);
alter table public.meeting_participant enable row level security;
create index meeting_participant_profile_idx on public.meeting_participant(profile_id);

-- ---- access helpers (definer -> bypass RLS -> no policy recursion) ----
-- can_access_meeting: participant OR readable-conversation OR readable-project OR governance.
create or replace function public.can_access_meeting(m uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meeting mt
    where mt.id = m
      and (
        public.is_admin_or_shareholder()
        or exists (
          select 1 from public.meeting_participant mp
          join public.profile p on p.id = mp.profile_id
          where mp.meeting_id = m and p.user_id = auth.uid()
        )
        or (mt.conversation_id is not null and public.can_read_conversation(mt.conversation_id))
        or (mt.project_id is not null and public.can_read_project(mt.project_id))
      )
  )
$$;

-- is_meeting_host: the caller holds a 'host' participant row, OR created the meeting.
create or replace function public.is_meeting_host(m uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.meeting_participant mp
    join public.profile p on p.id = mp.profile_id
    where mp.meeting_id = m and mp.role = 'host' and p.user_id = auth.uid()
  )
  or exists (
    select 1 from public.meeting mt
    join public.profile p on p.id = mt.created_by
    where mt.id = m and p.user_id = auth.uid()
  )
$$;

-- revoke from anon too (Supabase grants EXECUTE to anon on new public functions by default).
revoke all on function public.can_access_meeting(uuid), public.is_meeting_host(uuid)
  from public, anon;
grant execute on function public.can_access_meeting(uuid), public.is_meeting_host(uuid)
  to authenticated;

-- ---- RPCs (transactional, role-gated; definer so they can write across tables) ----

-- start an instant huddle from a chat surface; caller becomes the admitted host.
create or replace function public.start_huddle(p_conversation_id uuid)
returns public.meeting language plpgsql security definer set search_path = '' as $$
declare
  v_me   uuid := public.current_profile_id();
  v_conv public.conversation;
  v_m    public.meeting;
begin
  if not public.can_read_conversation(p_conversation_id) then
    raise exception 'cannot start a huddle in a conversation you cannot read';
  end if;

  select * into v_conv from public.conversation where id = p_conversation_id;

  insert into public.meeting (org_id, kind, status, conversation_id, project_id, title,
                              started_at, created_by)
  values (public.current_org_id(), 'huddle', 'live', p_conversation_id, v_conv.project_id,
          v_conv.title, now(), v_me)
  returning * into v_m;

  insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at)
  values (v_m.org_id, v_m.id, v_me, 'host', 'admitted', now());

  return v_m;
end $$;

-- schedule a meeting; creator is the accepted host, each invitee is invited.
create or replace function public.schedule_meeting(
  p_title text, p_agenda text, p_project_id uuid, p_conversation_id uuid,
  p_start timestamptz, p_end timestamptz, p_require_lobby boolean, p_invitee_ids uuid[])
returns public.meeting language plpgsql security definer set search_path = '' as $$
declare
  v_me  uuid := public.current_profile_id();
  v_org uuid := public.current_org_id();
  v_m   public.meeting;
  v_inv uuid;
begin
  insert into public.meeting (org_id, kind, status, conversation_id, project_id, title, agenda,
                              require_lobby, scheduled_start, scheduled_end, created_by)
  values (v_org, 'scheduled', 'scheduled', p_conversation_id, p_project_id, p_title, p_agenda,
          coalesce(p_require_lobby, false), p_start, p_end, v_me)
  returning * into v_m;

  insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status)
  values (v_org, v_m.id, v_me, 'host', 'accepted');

  if p_invitee_ids is not null then
    foreach v_inv in array p_invitee_ids loop
      if v_inv is distinct from v_me then
        insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status)
        values (v_org, v_m.id, v_inv, 'participant', 'invited')
        on conflict (meeting_id, profile_id) do nothing;
      end if;
    end loop;
  end if;

  return v_m;
end $$;

-- join a meeting: admitted immediately, or parked in the lobby ('waiting') when require_lobby
-- and the joiner is neither host nor already admitted. A host joining a scheduled meeting
-- flips it live.
create or replace function public.join_meeting(p_meeting uuid)
returns public.meeting_participant language plpgsql security definer set search_path = '' as $$
declare
  v_me   uuid := public.current_profile_id();
  v_m    public.meeting;
  v_host boolean;
  v_existing public.meeting_invite_status;
  v_target   public.meeting_invite_status;
  v_join     timestamptz;
  v_part public.meeting_participant;
begin
  if not public.can_access_meeting(p_meeting) then
    raise exception 'cannot join a meeting you cannot access';
  end if;

  select * into v_m from public.meeting where id = p_meeting;
  v_host := public.is_meeting_host(p_meeting);
  select invite_status into v_existing
    from public.meeting_participant where meeting_id = p_meeting and profile_id = v_me;

  if v_m.require_lobby and not v_host and coalesce(v_existing, 'invited') <> 'admitted' then
    v_target := 'waiting';
    v_join   := null;                       -- not in the room yet
  else
    v_target := 'admitted';
    v_join   := now();
  end if;

  insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at)
  values (v_m.org_id, p_meeting, v_me, 'participant', v_target, v_join)
  on conflict (meeting_id, profile_id) do update
    set invite_status = excluded.invite_status,
        joined_at     = coalesce(public.meeting_participant.joined_at, excluded.joined_at)
  returning * into v_part;

  if v_m.kind = 'scheduled' and v_m.status = 'scheduled' and v_host then
    update public.meeting set status = 'live', started_at = coalesce(started_at, now())
      where id = p_meeting;
  end if;

  return v_part;
end $$;

-- host admits a waiting participant out of the lobby.
create or replace function public.admit_participant(p_meeting uuid, p_profile uuid)
returns public.meeting_participant language plpgsql security definer set search_path = '' as $$
declare v_part public.meeting_participant;
begin
  if not public.is_meeting_host(p_meeting) then
    raise exception 'only a meeting host can admit participants';
  end if;

  update public.meeting_participant
    set invite_status = 'admitted', joined_at = coalesce(joined_at, now())
    where meeting_id = p_meeting and profile_id = p_profile
    returning * into v_part;

  if v_part.id is null then raise exception 'participant not found'; end if;
  return v_part;
end $$;

-- leave a meeting; the last admitted participant to leave ends it.
create or replace function public.leave_meeting(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := public.current_profile_id();
begin
  update public.meeting_participant set left_at = now()
    where meeting_id = p_meeting and profile_id = v_me;

  if not exists (
    select 1 from public.meeting_participant
    where meeting_id = p_meeting and invite_status = 'admitted' and left_at is null
  ) then
    update public.meeting set status = 'ended', ended_at = coalesce(ended_at, now())
      where id = p_meeting and status = 'live';
  end if;
end $$;

-- set/replace the meeting notes (host, or anyone with access). 27 surfaces them to the chat.
create or replace function public.set_meeting_notes(p_meeting uuid, p_notes text)
returns public.meeting language plpgsql security definer set search_path = '' as $$
declare v_m public.meeting;
begin
  if not (public.is_meeting_host(p_meeting) or public.can_access_meeting(p_meeting)) then
    raise exception 'cannot set notes on a meeting you cannot access';
  end if;

  update public.meeting set notes = p_notes, updated_at = now()
    where id = p_meeting returning * into v_m;

  if v_m.id is null then raise exception 'meeting not found'; end if;
  return v_m;
end $$;

-- an invitee declines a scheduled meeting (their OWN pending row only). A definer RPC so it
-- works despite the host-only direct-update policy, and can't be used to touch anyone else.
create or replace function public.decline_invite(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.meeting_participant set invite_status = 'declined'
    where meeting_id = p_meeting and profile_id = public.current_profile_id()
      and invite_status in ('invited','accepted','waiting');
end $$;

revoke all on function
  public.start_huddle(uuid),
  public.schedule_meeting(text, text, uuid, uuid, timestamptz, timestamptz, boolean, uuid[]),
  public.join_meeting(uuid), public.admit_participant(uuid, uuid),
  public.leave_meeting(uuid), public.set_meeting_notes(uuid, text),
  public.decline_invite(uuid)
from public, anon;
grant execute on function
  public.start_huddle(uuid),
  public.schedule_meeting(text, text, uuid, uuid, timestamptz, timestamptz, boolean, uuid[]),
  public.join_meeting(uuid), public.admit_participant(uuid, uuid),
  public.leave_meeting(uuid), public.set_meeting_notes(uuid, text),
  public.decline_invite(uuid)
to authenticated;

-- ---- RLS: meeting ----
create policy meeting_select on public.meeting for select to authenticated
  using (org_id = public.current_org_id() and public.can_access_meeting(id));
-- direct inserts are sane (RPCs are definer and bypass this); creator must stamp themselves.
create policy meeting_insert on public.meeting for insert to authenticated
  with check (org_id = public.current_org_id() and created_by = public.current_profile_id());
create policy meeting_update on public.meeting for update to authenticated
  using (org_id = public.current_org_id() and (public.is_meeting_host(id) or public.is_admin()))
  with check (org_id = public.current_org_id() and (public.is_meeting_host(id) or public.is_admin()));

-- ---- RLS: meeting_participant ----
create policy meeting_participant_select on public.meeting_participant for select to authenticated
  using (org_id = public.current_org_id() and public.can_access_meeting(meeting_id));
-- a host may add anyone; anyone with access may add themselves (the self-join path).
create policy meeting_participant_insert on public.meeting_participant for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and public.can_access_meeting(meeting_id)
    and (public.is_meeting_host(meeting_id) or profile_id = public.current_profile_id())
  );
-- DIRECT updates are HOST-ONLY. If a non-host could update their own row they would self-admit
-- past the lobby (set invite_status='admitted') without a host. All participant self-actions —
-- join / leave / decline — go through the definer RPCs below, which run as owner and bypass this
-- policy (the identity guard below still applies). This closes the lobby self-admit bypass.
create policy meeting_participant_update on public.meeting_participant for update to authenticated
  using      (org_id = public.current_org_id() and public.is_meeting_host(meeting_id))
  with check (org_id = public.current_org_id() and public.is_meeting_host(meeting_id));

-- ---- update-immutability guard: identity/location columns are frozen on every UPDATE (incl.
-- inside the definer RPCs); role / invite_status / joined_at / left_at may move. Direct
-- non-host self-updates are already blocked by the host-only policy above.
create or replace function public.meeting_participant_guard_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.org_id     := old.org_id;
  new.meeting_id := old.meeting_id;
  new.profile_id := old.profile_id;
  new.created_at := old.created_at;
  return new;
end $$;
create trigger meeting_participant_guard_update_bu before update on public.meeting_participant
  for each row execute function public.meeting_participant_guard_update();

-- trigger-only function: no client role needs EXECUTE (runs as owner via the trigger).
revoke execute on function public.meeting_participant_guard_update() from anon, authenticated, public;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE meeting (id UUID, org_id UUID,
   --   kind Enum8('huddle'=1,'scheduled'=2),
   --   status Enum8('scheduled'=1,'live'=2,'ended'=3,'canceled'=4),
   --   conversation_id Nullable(UUID), project_id Nullable(UUID), title Nullable(String),
   --   agenda Nullable(String), room_name String, require_lobby UInt8 DEFAULT 0,
   --   scheduled_start Nullable(DateTime64(3)), scheduled_end Nullable(DateTime64(3)),
   --   started_at Nullable(DateTime64(3)), ended_at Nullable(DateTime64(3)),
   --   notes Nullable(String), created_by Nullable(UUID),
   --   created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (org_id, id);
   -- CREATE TABLE meeting_participant (id UUID, org_id UUID, meeting_id UUID, profile_id UUID,
   --   role Enum8('host'=1,'participant'=2),
   --   invite_status Enum8('invited'=1,'accepted'=2,'declined'=3,'waiting'=4,'admitted'=5),
   --   joined_at Nullable(DateTime64(3)), left_at Nullable(DateTime64(3)), created_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(created_at) ORDER BY (meeting_id, profile_id);
   -- RLS, the SECURITY DEFINER access helpers, and the transactional RPCs are Postgres-only;
   -- in a ClickHouse pipeline the access predicates become query-layer WHERE filters and the
   -- RPC writes stay in Postgres (CH is not a transactional OLTP store). */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists meeting_participant_guard_update_bu on public.meeting_participant;
   drop function if exists public.meeting_participant_guard_update();
   drop policy if exists meeting_participant_update on public.meeting_participant;
   drop policy if exists meeting_participant_insert on public.meeting_participant;
   drop policy if exists meeting_participant_select on public.meeting_participant;
   drop policy if exists meeting_update on public.meeting;
   drop policy if exists meeting_insert on public.meeting;
   drop policy if exists meeting_select on public.meeting;
   drop function if exists public.decline_invite(uuid),
     public.set_meeting_notes(uuid, text), public.leave_meeting(uuid),
     public.admit_participant(uuid, uuid), public.join_meeting(uuid),
     public.schedule_meeting(text, text, uuid, uuid, timestamptz, timestamptz, boolean, uuid[]),
     public.start_huddle(uuid);
   drop function if exists public.is_meeting_host(uuid), public.can_access_meeting(uuid);
   drop table if exists public.meeting_participant;
   drop table if exists public.meeting; */
