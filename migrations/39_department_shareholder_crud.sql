-- 39_department_shareholder_crud.sql
-- Widen department + department_member write access so Shareholders (not only
-- Admins) can create/edit/delete departments and manage their membership.
-- Department bosses (Owner/PM) keep modifying only their own department's
-- members via is_dept_boss(). Members remain read-only (SELECT policies untouched).
-- Supersedes the is_admin()-only predicates set in 11_security_hardening.sql.

-- Postgres (runs):

-- department: create/edit/delete by Admin OR Shareholder (within current org)
drop policy if exists department_ins on public.department;
create policy department_ins on public.department for insert to authenticated
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
drop policy if exists department_upd on public.department;
create policy department_upd on public.department for update to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id())
  with check (public.is_admin_or_shareholder() and org_id = public.current_org_id());
drop policy if exists department_del on public.department;
create policy department_del on public.department for delete to authenticated
  using (public.is_admin_or_shareholder() and org_id = public.current_org_id());

-- department_member: managed by Admin/Shareholder OR the department's own boss
drop policy if exists dm_ins on public.department_member;
create policy dm_ins on public.department_member for insert to authenticated
  with check (org_id = public.current_org_id() and (public.is_admin_or_shareholder() or public.is_dept_boss(department_id)));
drop policy if exists dm_upd on public.department_member;
create policy dm_upd on public.department_member for update to authenticated
  using (org_id = public.current_org_id() and (public.is_admin_or_shareholder() or public.is_dept_boss(department_id)))
  with check (org_id = public.current_org_id() and (public.is_admin_or_shareholder() or public.is_dept_boss(department_id)));
drop policy if exists dm_del on public.department_member;
create policy dm_del on public.department_member for delete to authenticated
  using (org_id = public.current_org_id() and (public.is_admin_or_shareholder() or public.is_dept_boss(department_id)));

-- Down / rollback (restore the is_admin()-only predicates from migration 11):
-- drop policy if exists department_ins on public.department;
-- create policy department_ins on public.department for insert to authenticated
--   with check (public.is_admin() and org_id = public.current_org_id());
-- drop policy if exists department_upd on public.department;
-- create policy department_upd on public.department for update to authenticated
--   using (public.is_admin() and org_id = public.current_org_id())
--   with check (public.is_admin() and org_id = public.current_org_id());
-- drop policy if exists department_del on public.department;
-- create policy department_del on public.department for delete to authenticated
--   using (public.is_admin() and org_id = public.current_org_id());
-- drop policy if exists dm_ins on public.department_member;
-- create policy dm_ins on public.department_member for insert to authenticated
--   with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));
-- drop policy if exists dm_upd on public.department_member;
-- create policy dm_upd on public.department_member for update to authenticated
--   using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)))
--   with check (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));
-- drop policy if exists dm_del on public.department_member;
-- create policy dm_del on public.department_member for delete to authenticated
--   using (org_id = public.current_org_id() and (public.is_admin() or public.is_dept_boss(department_id)));

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- ClickHouse has no row-level security policies; this access control is enforced
-- at the application/query layer there. No CH port for these RLS statements.
