-- 27_meeting_notify.sql
-- Notification / activity / realtime wiring for the meeting tables from 26. Mirrors the
-- trigger-based routing pattern of 16_notification_routing.sql, gated by notif_wants_in_app().
--   1. invitee -> 'meeting_invite' notification when a scheduled invite is created.
--   2. meeting goes live -> announce: a channel gets one is_system "started a call" message
--      (no mass notify); a DM/group notifies its other members; scheduled invitees get a
--      'meeting_started' notification. Plus a 'project' activity row when project-linked.
--   3. meeting ends -> a 'project' activity row when project-linked.
--   4. notes first set -> one is_system message surfaced back to the linked conversation.
--   5. add meeting + meeting_participant to the supabase_realtime publication (live lobby/room).
-- No trigger updates the meeting row, so there is no recursion. System messages carry
-- is_system=true, which message_notify() (25) skips — so announcing never double-notifies.

-- Postgres (runs):

-- ---- 1. scheduled invite -> notification ----
create or replace function public.meeting_participant_notify_invite()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_creator uuid;
  v_title   text;
begin
  if new.invite_status <> 'invited' then
    return new;
  end if;
  select created_by, title into v_creator, v_title from public.meeting where id = new.meeting_id;
  if new.profile_id is distinct from v_creator
     and public.notif_wants_in_app(new.profile_id, 'meeting_invite') then
    insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
      values (new.org_id, new.profile_id, v_creator, 'meeting_invite', null, new.meeting_id,
              public.notif_name(v_creator) || ' invited you to ' || coalesce(v_title, 'a meeting'), false);
  end if;
  return new;
end $$;
create trigger meeting_participant_notify_invite_ai after insert on public.meeting_participant
  for each row execute function public.meeting_participant_notify_invite();

-- ---- 2/3/4. meeting lifecycle: started / ended / notes ----
create or replace function public.meeting_lifecycle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_became_live  boolean := new.status = 'live' and (tg_op = 'INSERT' or old.status is distinct from 'live');
  v_became_ended boolean := new.status = 'ended' and (tg_op = 'UPDATE' and old.status is distinct from 'ended');
  v_notes_set    boolean := new.notes is not null and btrim(new.notes) <> ''
                            and (tg_op = 'INSERT' or old.notes is distinct from new.notes);
  v_kind public.conversation_kind;
  r record;
begin
  -- 2. announce a meeting that just went live
  if v_became_live then
    if new.conversation_id is not null then
      select kind into v_kind from public.conversation where id = new.conversation_id;
      if v_kind in ('channel_project','channel_department') then
        insert into public.message(org_id, conversation_id, author_id, body, is_system)
          values (new.org_id, new.conversation_id, new.created_by,
                  public.notif_name(new.created_by) || ' started a call', true);
      else
        for r in
          select cm.profile_id from public.conversation_member cm
          where cm.conversation_id = new.conversation_id and cm.profile_id is distinct from new.created_by
        loop
          if public.notif_wants_in_app(r.profile_id, 'meeting_started') then
            insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
              values (new.org_id, r.profile_id, new.created_by, 'meeting_started', null, new.id,
                      public.notif_name(new.created_by) || ' started a call', false);
          end if;
        end loop;
      end if;
    end if;
    -- scheduled invitees get a heads-up too (they may not be conversation members)
    if new.kind = 'scheduled' then
      for r in
        select mp.profile_id from public.meeting_participant mp
        where mp.meeting_id = new.id and mp.invite_status in ('invited','accepted')
          and mp.profile_id is distinct from new.created_by
      loop
        if public.notif_wants_in_app(r.profile_id, 'meeting_started') then
          insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
            values (new.org_id, r.profile_id, new.created_by, 'meeting_started', null, new.id,
                    public.notif_name(new.created_by) || ' started "' || coalesce(new.title,'a meeting') || '"', false);
        end if;
      end loop;
    end if;
    -- project activity (activity_scope has no 'meeting' value; only record when project-linked)
    if new.project_id is not null then
      insert into public.activity(org_id, actor_id, type, scope, scope_id, payload)
        values (new.org_id, new.created_by, 'meeting_started', 'project', new.project_id,
                jsonb_build_object('meeting_id', new.id, 'title', new.title));
    end if;
  end if;

  -- 3. ended
  if v_became_ended and new.project_id is not null then
    insert into public.activity(org_id, actor_id, type, scope, scope_id, payload)
      values (new.org_id, new.created_by, 'meeting_ended', 'project', new.project_id,
              jsonb_build_object('meeting_id', new.id, 'title', new.title));
  end if;

  -- 4. notes surfaced to the linked conversation (once, on first set / change)
  if v_notes_set and new.conversation_id is not null then
    insert into public.message(org_id, conversation_id, author_id, body, is_system)
      values (new.org_id, new.conversation_id, new.created_by,
              'Notes added to "' || coalesce(new.title,'the meeting') || '"', true);
  end if;

  return new;
end $$;
create trigger meeting_lifecycle_aiu after insert or update on public.meeting
  for each row execute function public.meeting_lifecycle();

-- trigger-only functions: no client role needs EXECUTE.
revoke execute on function
  public.meeting_participant_notify_invite(), public.meeting_lifecycle()
from anon, authenticated, public;

-- ---- 5. realtime: stream live lobby + room + participant state (idempotent) ----
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname='supabase_realtime' and schemaname='public' and tablename='meeting') then
    alter publication supabase_realtime add table public.meeting;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname='supabase_realtime' and schemaname='public' and tablename='meeting_participant') then
    alter publication supabase_realtime add table public.meeting_participant;
  end if;
end $$;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — trigger-based notification/activity routing and logical-replication publications are
   Postgres/Supabase-only; in a ClickHouse pipeline these become application-side inserts + a CDC
   stream. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   alter publication supabase_realtime drop table public.meeting_participant;
   alter publication supabase_realtime drop table public.meeting;
   drop trigger if exists meeting_lifecycle_aiu on public.meeting;
   drop trigger if exists meeting_participant_notify_invite_ai on public.meeting_participant;
   drop function if exists public.meeting_lifecycle(), public.meeting_participant_notify_invite(); */
