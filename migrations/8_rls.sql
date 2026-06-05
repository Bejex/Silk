-- 8_rls.sql
-- Row-level security: the real enforcement boundary (PRD §10). RLS is already ENABLED
-- on every table (deny-all) from their create migrations; this adds the policies.
-- Read = org-mate / dept-member / governance; write = role-gated. All cross-table checks
-- go through SECURITY DEFINER helpers so policies never recurse.

-- Postgres (runs):

-- ---- workstream/task visibility helpers (definer → bypass RLS → no recursion) ----
create or replace function public.pd_dept(pd uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select department_id from public.project_department where id = pd
$$;
create or replace function public.task_pd(t uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select project_department_id from public.task where id = t
$$;
create or replace function public.can_read_workstream(pd uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin_or_shareholder() or public.is_dept_member(public.pd_dept(pd))
$$;
create or replace function public.can_write_workstream(pd uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or public.is_dept_boss(public.pd_dept(pd))
$$;
revoke all on function public.pd_dept(uuid), public.task_pd(uuid),
  public.can_read_workstream(uuid), public.can_write_workstream(uuid) from public;
grant execute on function public.pd_dept(uuid), public.task_pd(uuid),
  public.can_read_workstream(uuid), public.can_write_workstream(uuid) to authenticated;

-- ---- organization ----
create policy organization_select on public.organization for select to authenticated
  using (id = public.current_org_id());
create policy organization_update on public.organization for update to authenticated
  using (public.is_admin() and id = public.current_org_id())
  with check (public.is_admin() and id = public.current_org_id());

-- ---- profile (recursion-safe pair + admin manage) ----
create policy profile_select_self on public.profile for select to authenticated
  using (user_id = auth.uid());
create policy profile_select_orgmates on public.profile for select to authenticated
  using (org_id = public.current_org_id());
create policy profile_update_self on public.profile for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy profile_update_admin on public.profile for update to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

-- guard: only admins may change org_role / status / org_id (RLS can't gate columns)
create or replace function public.profile_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.org_role is distinct from old.org_role
      or new.status is distinct from old.status
      or new.org_id is distinct from old.org_id)
     and not public.is_admin() then
    raise exception 'only admins can change org_role/status/org_id';
  end if;
  return new;
end $$;
create trigger profile_guard_bu before update on public.profile
  for each row execute function public.profile_guard();

-- ---- department + membership ----
create policy department_select on public.department for select to authenticated
  using (org_id = public.current_org_id());
create policy department_write on public.department for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

create policy dm_select on public.department_member for select to authenticated
  using (org_id = public.current_org_id());
create policy dm_write on public.department_member for all to authenticated
  using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)))
  with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));

-- ---- project + workstreams + edges ----
create policy project_select on public.project for select to authenticated
  using (org_id = public.current_org_id());
create policy project_write on public.project for all to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());

create policy pd_select on public.project_department for select to authenticated
  using (org_id = public.current_org_id() and (public.is_admin_or_shareholder() or public.is_dept_member(department_id)));
create policy pd_write on public.project_department for all to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());

create policy we_select on public.workstream_edge for select to authenticated
  using (org_id = public.current_org_id());
create policy we_write on public.workstream_edge for all to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());

-- ---- task + checklist ----
create policy task_select on public.task for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_workstream(project_department_id));
create policy task_write on public.task for all to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(project_department_id))
  with check (org_id = public.current_org_id() and public.can_write_workstream(project_department_id));

create policy checklist_select on public.checklist_item for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_workstream(public.task_pd(task_id)));
create policy checklist_write on public.checklist_item for all to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)))
  with check (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));

-- ---- comment (members read+comment; edit own) ----
create policy comment_select on public.comment for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_workstream(public.task_pd(task_id)));
create policy comment_insert on public.comment for insert to authenticated
  with check (org_id = public.current_org_id() and public.can_read_workstream(public.task_pd(task_id))
              and author_id = public.current_profile_id());
create policy comment_update_own on public.comment for update to authenticated
  using (author_id = public.current_profile_id())
  with check (author_id = public.current_profile_id());
create policy comment_delete_own on public.comment for delete to authenticated
  using (author_id = public.current_profile_id() or public.is_admin());

-- ---- handoff: see org-wide; create from your dept; resolve only as TARGET dept boss ----
create policy handoff_select on public.handoff for select to authenticated
  using (org_id = public.current_org_id());
create policy handoff_insert on public.handoff for insert to authenticated
  with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(from_department_id)));
create policy handoff_update on public.handoff for update to authenticated
  using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(to_department_id)))
  with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(to_department_id)));
-- (no DELETE policy: hand-offs are audit records; "withdraw" = status change)

create policy handoff_message_select on public.handoff_message for select to authenticated
  using (org_id = public.current_org_id());
create policy handoff_message_insert on public.handoff_message for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and author_id = public.current_profile_id()
    and exists (
      select 1 from public.handoff h
      where h.id = handoff_id
        and (public.is_admin() or public.is_dept_member(h.from_department_id) or public.is_dept_member(h.to_department_id))
    )
  );

-- ---- activity: read org-wide; inserts only via triggers/definer (audit integrity) ----
create policy activity_select on public.activity for select to authenticated
  using (org_id = public.current_org_id());

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — ClickHouse has no row-level security; tenant/role filtering is applied in the
   query layer (WHERE org_id = ... ) or via separate per-tenant tables/databases. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- drop each policy by name, then:
   -- drop trigger if exists profile_guard_bu on public.profile;
   -- drop function if exists public.profile_guard();
   -- drop function if exists public.can_write_workstream(uuid), public.can_read_workstream(uuid),
   --   public.task_pd(uuid), public.pd_dept(uuid); */
