-- 41_member_board_moves.sql
-- Let a plain department Member run their own board day-to-day: move cards between
-- columns (status), reorder within a column (position), and reassign (assignee_id).
--
-- Background: migration 18 already opened a member-write path — the task UPDATE policy
-- (`task_upd`) admits a dept member when the org flag `members_may_reassign` is ON — but
-- its column-guard trigger (`task_member_reassign_guard`) only permitted `assignee_id`
-- to change; `status` and `position` were in the immutable tuple, so a member dragging a
-- card was silently rejected (0 rows, no error) and the move vanished on refresh. Creating,
-- renaming, deleting, re-prioritizing, (un)locking, and editing labels/dates stay
-- boss/admin only (task INSERT/DELETE policies are unchanged).
--
-- Two changes:
--   1. Broaden the column guard so a member may also change `status` and `position`.
--   2. Turn `members_may_reassign` ON for the org so it works out of the box (still a
--      toggle on the Roles & access screen). The flag now means "members may move &
--      reassign tasks on their board."

-- Postgres (runs):

-- (1) Recreate the guard: members may change assignee_id, status, position only.
-- Everything else stays immutable for a member (bosses/admins keep full edit rights, and
-- the server/service-role path with no JWT is trusted). The existing
-- task_member_reassign_guard_bu trigger keeps pointing at this function.
create or replace function public.task_member_reassign_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;            -- seed / service-role
  if public.is_admin()
     or public.is_dept_boss(public.pd_dept(new.project_department_id)) then
    return new;                                                       -- full write rights
  end if;
  -- A member who only got UPDATE rights via members_may_reassign may move (status),
  -- reorder (position), and reassign (assignee_id) — nothing else.
  if (new.id, new.org_id, new.project_id, new.project_department_id, new.key, new.title,
      new.description, new.priority, new.reporter_id, new.due_date,
      new.locked, new.labels, new.created_at)
     is distinct from
     (old.id, old.org_id, old.project_id, old.project_department_id, old.key, old.title,
      old.description, old.priority, old.reporter_id, old.due_date,
      old.locked, old.labels, old.created_at)
  then
    raise exception 'members may only move, reorder, or reassign a task, not edit other fields';
  end if;
  return new;
end $$;

-- (2) Enable the flag for the org (jsonb merge — preserve the other policy keys).
update public.organization
set settings = jsonb_set(
      coalesce(settings, '{}'::jsonb),
      '{policies,members_may_reassign}',
      'true'::jsonb,
      true
    )
where id = public.current_org_id() or public.current_org_id() is null;

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- N/A — RLS policies, policy-flag gating, and column-guard triggers are Postgres-only.
-- In a ClickHouse pipeline these authorization rules live in the application layer,
-- which whitelists the editable columns (status/position/assignee_id) before issuing
-- the mutation.

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore the migration-18 guard (assignee_id only; status/position immutable):
   create or replace function public.task_member_reassign_guard()
   returns trigger language plpgsql security definer set search_path = '' as $$
   begin
     if (select auth.uid()) is null then return new; end if;
     if public.is_admin()
        or public.is_dept_boss(public.pd_dept(new.project_department_id)) then
       return new;
     end if;
     if (new.id, new.org_id, new.project_id, new.project_department_id, new.key, new.title,
         new.description, new.status, new.priority, new.reporter_id, new.due_date,
         new.position, new.locked, new.labels, new.created_at)
        is distinct from
        (old.id, old.org_id, old.project_id, old.project_department_id, old.key, old.title,
         old.description, old.status, old.priority, old.reporter_id, old.due_date,
         old.position, old.locked, old.labels, old.created_at)
     then
       raise exception 'members may only reassign a task (assignee), not edit other fields';
     end if;
     return new;
   end $$;
   -- and turn the flag back off:
   update public.organization
   set settings = jsonb_set(settings, '{policies,members_may_reassign}', 'false'::jsonb, true)
   where id = public.current_org_id(); */
