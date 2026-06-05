-- 18_roles_policy_enforcement.sql
-- The roles-policy-enforcement design gap: make the org-level policy toggles stored in
-- organization.settings.policies (set on the Roles & access screen) actually change RLS
-- behavior, instead of being inert preferences.
--
-- Implemented here: `members_may_reassign`. When ON, a plain department Member (not a
-- boss) may reassign a task within their own workstream — but ONLY the assignee, nothing
-- else (enforced by a column guard, since RLS can't gate individual columns). When OFF,
-- behavior is unchanged (boss/admin only). Drop+recreate of the task UPDATE policy is
-- non-destructive.
--
-- Still pending (documented, not built): `shareholders_view_financials` needs budget/burn
-- columns that don't exist yet; `admins_act_as_user` needs an impersonation + audit path.
-- The "require gate approval before hand-off" invariant is enforced by the flow engine and
-- is intentionally locked in the UI.

-- Postgres (runs):

-- reads a boolean policy flag from the current org's settings.policies jsonb
create or replace function public.policy_enabled(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((o.settings->'policies'->>p_key)::boolean, false)
  from public.organization o where o.id = public.current_org_id()
$$;
revoke all on function public.policy_enabled(text) from public, anon;
grant execute on function public.policy_enabled(text) to authenticated;

-- widen task UPDATE: bosses/admins as before, OR a dept member when members_may_reassign is on
drop policy task_upd on public.task;
create policy task_upd on public.task for update to authenticated
  using (
    org_id = public.current_org_id() and (
      public.can_write_workstream(project_department_id)
      or (public.policy_enabled('members_may_reassign')
          and public.is_dept_member(public.pd_dept(project_department_id)))
    )
  )
  with check (
    org_id = public.current_org_id() and (
      public.can_write_workstream(project_department_id)
      or (public.policy_enabled('members_may_reassign')
          and public.is_dept_member(public.pd_dept(project_department_id)))
    )
  );

-- column guard: a member who only got UPDATE rights via members_may_reassign may change
-- assignee_id only. Bosses/admins keep full edit rights; server-side (no JWT) is trusted.
create or replace function public.task_member_reassign_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;            -- seed / service-role
  if public.is_admin()
     or public.is_dept_boss(public.pd_dept(new.project_department_id)) then
    return new;                                                       -- full write rights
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
revoke execute on function public.task_member_reassign_guard() from public, authenticated;
create trigger task_member_reassign_guard_bu before update on public.task
  for each row execute function public.task_member_reassign_guard();

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — RLS policies, policy-flag gating, and column-guard triggers are Postgres-only.
   In a ClickHouse pipeline these authorization rules live in the application layer. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists task_member_reassign_guard_bu on public.task;
   drop function if exists public.task_member_reassign_guard();
   drop policy task_upd on public.task;
   create policy task_upd on public.task for update to authenticated
     using (org_id = public.current_org_id() and public.can_write_workstream(project_department_id))
     with check (org_id = public.current_org_id() and public.can_write_workstream(project_department_id));
   drop function if exists public.policy_enabled(text); */
