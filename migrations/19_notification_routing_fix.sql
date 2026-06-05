-- 19_notification_routing_fix.sql
-- Hardening fix for migration 16. Two issues when a task is written WITHOUT a JWT
-- (service-role / automation / future seed paths) — current_profile_id() is null:
--   1. notif_name(null) returned NULL (no profile row), so the assigned/reassigned
--      body string became NULL and the notification NOT-NULL constraint aborted the
--      whole task UPDATE.
--   2. We don't want system/seed task writes to spawn "Someone assigned you…" rows.
-- Fix: make notif_name null-safe (fallback 'Someone'), and only route assigned/
-- reassigned notifications for genuine user-attributed actions (v_actor not null).
-- 'blocked' stays unguarded: it's a system/flow event with no actor in its copy.
-- Additive: re-creates two functions; no schema change.

-- Postgres (runs):

create or replace function public.notif_name(p uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select coalesce(nullif(p2.full_name, ''), p2.email) from public.profile p2 where p2.id = p),
    'Someone')
$$;
revoke execute on function public.notif_name(uuid) from public, authenticated;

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
      if v_actor is not null and new.assignee_id is distinct from v_actor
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
      if v_actor is not null and new.assignee_id is not null and new.assignee_id is distinct from v_actor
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
revoke execute on function public.task_activity() from public, authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — trigger/function hardening is Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore the migration 16 definitions of notif_name(uuid) and task_activity(). */
