-- 16_notification_routing.sql
-- The notifications-backend design gap: stop relying on the dev seed and actually
-- ROUTE events into public.notification via SECURITY DEFINER triggers (clients still
-- cannot INSERT directly — there is no INSERT policy). Every insert is gated by
-- notif_wants_in_app() so a recipient's preferences / pause / snooze are honored.
-- Covered events:
--   * hand-off requested   -> target-department Owners/PMs   (type=handoff, action=true)
--   * hand-off resolved     -> the requester                 (approved|rejected|changes)
--   * task assigned/reassigned -> the (new) assignee          (assigned|reassigned)
--   * task blocked by a gate   -> the assignee                (blocked)
--   * @mention in a comment    -> the mentioned profiles      (mention)  [token-based; see note]
-- Plus a column guard so a client UPDATE on a notification can only change read_at.
-- Additive: new helpers/triggers; task_activity() is re-created preserving prior behavior.

-- Postgres (runs):

-- ---- display-name helper for notification copy ----
create or replace function public.notif_name(p uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(p2.full_name, ''), p2.email, 'Someone')
  from public.profile p2 where p2.id = p
$$;
revoke all on function public.notif_name(uuid) from public;

-- ---- task assignment / blocked routing (re-create task_activity, behavior-preserving) ----
create or replace function public.task_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := public.current_profile_id();
  v_proj  text;
begin
  if tg_op = 'INSERT' then
    insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
      values (new.org_id, 'task', new.id, coalesce(v_actor, new.reporter_id), 'created',
              jsonb_build_object('title', new.title));
    if new.assignee_id is not null then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'assigned',
                jsonb_build_object('to', new.assignee_id));
      if new.assignee_id is distinct from v_actor
         and public.notif_wants_in_app(new.assignee_id, 'assigned') then
        v_proj := (select name from public.project where id = new.project_id);
        insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
          values (new.org_id, new.assignee_id, v_actor, 'assigned', 'task', new.id,
                  public.notif_name(v_actor) || ' assigned you ' || new.title
                    || coalesce(' on ' || v_proj, ''), false);
      end if;
    end if;

  elsif tg_op = 'UPDATE' then
    if new.assignee_id is distinct from old.assignee_id then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'reassigned',
                jsonb_build_object('from', old.assignee_id, 'to', new.assignee_id));
      if new.assignee_id is not null and new.assignee_id is distinct from v_actor
         and public.notif_wants_in_app(new.assignee_id, 'reassigned') then
        v_proj := (select name from public.project where id = new.project_id);
        insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
          values (new.org_id, new.assignee_id, v_actor, 'reassigned', 'task', new.id,
                  public.notif_name(v_actor) || ' reassigned ' || new.title || ' to you'
                    || coalesce(' on ' || v_proj, ''), false);
      end if;
    end if;
    if new.status is distinct from old.status then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'status_changed',
                jsonb_build_object('from', old.status, 'to', new.status));
    end if;
    if new.locked and not old.locked and new.assignee_id is not null
       and public.notif_wants_in_app(new.assignee_id, 'blocked') then
      v_proj := (select name from public.project where id = new.project_id);
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, new.assignee_id, v_actor, 'blocked', 'task', new.id,
                new.title || ' is blocked by a gate' || coalesce(' on ' || v_proj, ''), false);
    end if;
  end if;
  return new;
end $$;

-- ---- hand-off requested -> target-department bosses ----
create or replace function public.handoff_notify_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_to   text := (select name from public.department where id = new.to_department_id);
  v_kind text := case when new.kind = 'approval'
                      then 'requested approval from ' else 'requested a hand-off to ' end;
  r record;
begin
  for r in
    select distinct dm.profile_id
    from public.department_member dm
    where dm.department_id = new.to_department_id and dm.dept_role in ('owner','pm')
  loop
    if r.profile_id is distinct from new.created_by
       and public.notif_wants_in_app(r.profile_id, 'handoff') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, r.profile_id, new.created_by, 'handoff', 'handoff', new.id,
                public.notif_name(new.created_by) || ' ' || v_kind || v_to || ': ' || new.title, true);
    end if;
  end loop;
  return new;
end $$;
create trigger handoff_notify_ai after insert on public.handoff
  for each row execute function public.handoff_notify_created();

-- ---- hand-off resolved -> the requester ----
create or replace function public.handoff_notify_resolved()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_type public.notification_type;
  v_verb text;
begin
  if new.status is distinct from old.status
     and new.status in ('approved','rejected','changes_requested') then
    v_type := case new.status
      when 'approved' then 'approved'
      when 'rejected' then 'rejected'
      when 'changes_requested' then 'changes' end::public.notification_type;
    v_verb := case new.status
      when 'approved' then ' approved your hand-off: '
      when 'rejected' then ' rejected your hand-off: '
      when 'changes_requested' then ' requested changes on: ' end;
    if new.created_by is not null and new.created_by is distinct from new.resolved_by
       and public.notif_wants_in_app(new.created_by, v_type) then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, new.created_by, new.resolved_by, v_type, 'handoff', new.id,
                public.notif_name(new.resolved_by) || v_verb || new.title, false);
    end if;
  end if;
  return new;
end $$;
create trigger handoff_notify_au after update on public.handoff
  for each row execute function public.handoff_notify_resolved();

-- ---- @mention in a comment -> the mentioned profiles ----
-- Mentions are detected from a structured token "@[[<profile_uuid>]]" embedded in the body.
-- The trigger is ready; the comment composer does not yet emit this token (the rich
-- mention-input is the remaining frontend piece — see docs/design-gaps/notifications-backend.md).
create or replace function public.comment_notify_mentions()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_pid uuid;
begin
  for v_pid in
    select distinct (regexp_matches(new.body, '@\[\[([0-9a-fA-F-]{36})\]\]', 'g'))[1]::uuid
  loop
    if v_pid is distinct from new.author_id
       and exists (select 1 from public.profile p where p.id = v_pid and p.org_id = new.org_id)
       and public.notif_wants_in_app(v_pid, 'mention') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, v_pid, new.author_id, 'mention', 'task', new.task_id,
                public.notif_name(new.author_id) || ' mentioned you in a comment', false);
    end if;
  end loop;
  return new;
end $$;
create trigger comment_notify_ai after insert on public.comment
  for each row execute function public.comment_notify_mentions();

-- ---- column guard: a client UPDATE on a notification may only change read_at ----
create or replace function public.notification_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.id, new.org_id, new.recipient_id, new.actor_id, new.type,
      new.scope, new.scope_id, new.body, new.action, new.created_at)
     is distinct from
     (old.id, old.org_id, old.recipient_id, old.actor_id, old.type,
      old.scope, old.scope_id, old.body, old.action, old.created_at)
  then
    raise exception 'only read_at may be updated on a notification';
  end if;
  return new;
end $$;
create trigger notification_guard_bu before update on public.notification
  for each row execute function public.notification_guard();

-- trigger-only functions: no role needs EXECUTE (they run as owner via the trigger)
revoke execute on function
  public.task_activity(), public.handoff_notify_created(), public.handoff_notify_resolved(),
  public.comment_notify_mentions(), public.notification_guard(), public.notif_name(uuid)
from public, authenticated;
-- notif_wants_in_app is called inside these definer functions; keep it executable for them
grant execute on function public.notif_name(uuid) to postgres;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — event routing is implemented with Postgres triggers/functions writing to the
   notification table. In a ClickHouse-backed pipeline these become application-side or
   materialized-view inserts; there is no trigger system to port. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists notification_guard_bu on public.notification;
   drop trigger if exists comment_notify_ai on public.comment;
   drop trigger if exists handoff_notify_au on public.handoff;
   drop trigger if exists handoff_notify_ai on public.handoff;
   drop function if exists public.notification_guard(), public.comment_notify_mentions(),
     public.handoff_notify_resolved(), public.handoff_notify_created();
   drop function if exists public.notif_name(uuid);
   -- restore task_activity() to its 6_tasks.sql definition (activity-only, no notifications). */
