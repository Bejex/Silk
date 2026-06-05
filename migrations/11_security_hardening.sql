-- 11_security_hardening.sql
-- Resolve Supabase advisor findings after the schema/RLS landed:
--  * set search_path on the two remaining mutable-search-path functions
--  * remove anon RPC access to all public functions; trigger-only functions need no EXECUTE
--  * wrap auth.uid() in (select ...) in profile policies (per-row init-plan perf)
--  * split FOR ALL write policies into INSERT/UPDATE/DELETE so SELECT isn't double-gated
-- (The remaining "authenticated can execute SECURITY DEFINER function" WARNs are expected:
--  RLS helper functions must be executable by authenticated to be usable inside policies.)

-- Postgres (runs):

-- 1) search_path hardening
alter function public.set_updated_at() set search_path = '';
alter function public.derive_key(text) set search_path = '';

-- 2) anon must never call any public function via PostgREST RPC
revoke execute on all functions in schema public from anon;

-- trigger-only functions run as owner via the trigger mechanism; no role needs EXECUTE
revoke execute on function
  public.set_updated_at(), public.handle_new_user(), public.task_activity(),
  public.task_assign_key(), public.profile_guard()
from public, authenticated;

-- re-assert EXECUTE for RLS helpers + intended client RPCs (authenticated only)
grant execute on function
  public.current_org_id(), public.current_org_role(), public.current_profile_id(),
  public.is_admin(), public.is_admin_or_shareholder(),
  public.is_dept_boss(uuid), public.is_dept_member(uuid),
  public.pd_dept(uuid), public.task_pd(uuid),
  public.can_read_workstream(uuid), public.can_write_workstream(uuid),
  public.next_task_key(uuid), public.derive_key(text),
  public.create_project(jsonb), public.resolve_handoff(uuid, text, text),
  public.invite_user(text, public.org_role, uuid[]), public.complete_setup()
to authenticated;

-- 3) profile self-policies: (select auth.uid()) so it evaluates once per query
drop policy profile_select_self on public.profile;
create policy profile_select_self on public.profile for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy profile_update_self on public.profile;
create policy profile_update_self on public.profile for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4) split FOR ALL write policies into write-only actions (SELECT handled by *_select)
drop policy department_write on public.department;
create policy department_ins on public.department for insert to authenticated
  with check (public.is_admin() and org_id = public.current_org_id());
create policy department_upd on public.department for update to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());
create policy department_del on public.department for delete to authenticated
  using (public.is_admin() and org_id = public.current_org_id());

drop policy dm_write on public.department_member;
create policy dm_ins on public.department_member for insert to authenticated
  with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));
create policy dm_upd on public.department_member for update to authenticated
  using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)))
  with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));
create policy dm_del on public.department_member for delete to authenticated
  using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));

drop policy project_write on public.project;
create policy project_ins on public.project for insert to authenticated
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy project_upd on public.project for update to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy project_del on public.project for delete to authenticated
  using (public.is_admin() and org_id = public.current_org_id());

drop policy pd_write on public.project_department;
create policy pd_ins on public.project_department for insert to authenticated
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy pd_upd on public.project_department for update to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy pd_del on public.project_department for delete to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id());

drop policy we_write on public.workstream_edge;
create policy we_ins on public.workstream_edge for insert to authenticated
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy we_upd on public.workstream_edge for update to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
create policy we_del on public.workstream_edge for delete to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id());

drop policy task_write on public.task;
create policy task_ins on public.task for insert to authenticated
  with check (org_id = public.current_org_id() and public.can_write_workstream(project_department_id));
create policy task_upd on public.task for update to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(project_department_id))
  with check (org_id = public.current_org_id() and public.can_write_workstream(project_department_id));
create policy task_del on public.task for delete to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(project_department_id));

drop policy checklist_write on public.checklist_item;
create policy checklist_ins on public.checklist_item for insert to authenticated
  with check (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));
create policy checklist_upd on public.checklist_item for update to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)))
  with check (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));
create policy checklist_del on public.checklist_item for delete to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — grants, RLS policies, and search_path are Postgres-only concepts. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- recreate the original *_write FOR ALL policies and profile self-policies;
   -- re-grant EXECUTE as in migrations 3/4/6/8/9. */
