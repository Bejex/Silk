-- 43_meeting_reschedule_cancel.sql
-- The host-side scheduling lifecycle RPCs the flow from 26 was missing — reschedule and cancel a
-- still-scheduled meeting — plus an invitee accept (the positive mirror of decline_invite from 26).
-- Together with schedule_meeting/decline_invite this completes "schedule a call, invite people,
-- then move / call off / RSVP," so scheduling stops being a one-shot create.
--
-- Notification type: REUSE the existing 'meeting_invite' value (added in 22). New enum values can't
-- be used in the same transaction that adds them, so 22 established that ALTER TYPE ... ADD VALUE
-- lives in its own migration; reusing 'meeting_invite' keeps this whole file in one transaction.
-- The differentiating copy lives in the notification body, exactly as 27 differentiates its own
-- meeting bodies. Time is intentionally NOT formatted into the body: these run server-side in UTC
-- and can't know each recipient's zone — the new time surfaces (localized) in the meeting view.
--
-- Notify INSIDE the RPCs (not via new triggers): a reschedule only moves scheduled_start/end and a
-- cancel only sets status='canceled' — neither is a state the meeting_lifecycle trigger (27) reacts
-- to (it keys off ->'live' / ->'ended'), so there is no trigger event to hook and no double-fire.
-- This mirrors decline_invite's "self-contained definer RPC" shape. All three are security definer,
-- so they bypass the host-only meeting_update / meeting_participant_update policies from 26; the
-- explicit is_meeting_host() guard is the real authorization gate for the two host RPCs, and
-- accept_invite is self-scoped via current_profile_id() (no host guard), just like decline_invite.

-- Postgres (runs):

-- ---- reschedule a still-scheduled meeting (host only); ping the invitees ----
create or replace function public.reschedule_meeting(
  p_meeting uuid, p_start timestamptz, p_end timestamptz)
returns public.meeting language plpgsql security definer set search_path = '' as $$
declare
  v_m public.meeting;
  r   record;
begin
  if not public.is_meeting_host(p_meeting) then
    raise exception 'only a meeting host can reschedule';
  end if;

  update public.meeting
    set scheduled_start = p_start, scheduled_end = p_end, updated_at = now()
    where id = p_meeting and status = 'scheduled'
    returning * into v_m;

  if v_m.id is null then
    raise exception 'can only reschedule a scheduled meeting';
  end if;

  for r in
    select mp.profile_id, mp.org_id from public.meeting_participant mp
    where mp.meeting_id = p_meeting
      and mp.invite_status in ('invited','accepted','waiting')
      and mp.profile_id is distinct from v_m.created_by
  loop
    if public.notif_wants_in_app(r.profile_id, 'meeting_invite') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (r.org_id, r.profile_id, v_m.created_by, 'meeting_invite', null, v_m.id,
                public.notif_name(v_m.created_by) || ' rescheduled "' || coalesce(v_m.title,'a meeting') || '"', false);
    end if;
  end loop;

  return v_m;
end $$;

-- ---- cancel a scheduled (or live) meeting (host only); ping the invitees. Idempotent. ----
create or replace function public.cancel_meeting(p_meeting uuid)
returns public.meeting language plpgsql security definer set search_path = '' as $$
declare
  v_m public.meeting;
  r   record;
begin
  if not public.is_meeting_host(p_meeting) then
    raise exception 'only a meeting host can cancel';
  end if;

  update public.meeting
    set status = 'canceled', ended_at = coalesce(ended_at, now()), updated_at = now()
    where id = p_meeting and status in ('scheduled','live')
    returning * into v_m;

  if v_m.id is null then
    return v_m;  -- already canceled/ended -> no row, no re-notify (idempotent no-op)
  end if;

  for r in
    select mp.profile_id, mp.org_id from public.meeting_participant mp
    where mp.meeting_id = p_meeting
      and mp.invite_status in ('invited','accepted','waiting')
      and mp.profile_id is distinct from v_m.created_by
  loop
    if public.notif_wants_in_app(r.profile_id, 'meeting_invite') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (r.org_id, r.profile_id, v_m.created_by, 'meeting_invite', null, v_m.id,
                public.notif_name(v_m.created_by) || ' canceled "' || coalesce(v_m.title,'a meeting') || '"', false);
    end if;
  end loop;

  return v_m;
end $$;

-- ---- an invitee accepts a scheduled meeting (their OWN pending row only). Mirror of
-- decline_invite (26): a definer RPC so it works despite the host-only direct-update policy, and
-- can't touch anyone else. Idempotent — excludes already-'accepted'; won't flip a 'declined' row. ----
create or replace function public.accept_invite(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.meeting_participant set invite_status = 'accepted'
    where meeting_id = p_meeting and profile_id = public.current_profile_id()
      and invite_status in ('invited','waiting');
end $$;

revoke all on function
  public.reschedule_meeting(uuid, timestamptz, timestamptz),
  public.cancel_meeting(uuid),
  public.accept_invite(uuid)
from public, anon;
grant execute on function
  public.reschedule_meeting(uuid, timestamptz, timestamptz),
  public.cancel_meeting(uuid),
  public.accept_invite(uuid)
to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — these are Postgres-only transactional, role-gated SECURITY DEFINER RPCs (the access guards
   are Postgres functions and the writes span meeting / meeting_participant / notification). In a
   ClickHouse pipeline the writes stay in Postgres; CH is not a transactional OLTP store. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.accept_invite(uuid),
     public.cancel_meeting(uuid),
     public.reschedule_meeting(uuid, timestamptz, timestamptz); */
