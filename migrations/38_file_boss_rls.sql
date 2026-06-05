-- 38_file_boss_rls.sql
-- Broaden file Rename/Delete from "creator-or-admin" to "project dept-boss" for
-- project-scoped files. Background (migration 24): file UPDATE/DELETE were
-- restricted to the file's creator or an admin. That makes the project Files tab
-- (and chat attachments, which also carry project_id) un-manageable by a
-- department boss who didn't personally upload the file. Decision: project files
-- are manageable by an Admin or any Owner/PM of a department on that project;
-- non-project files (task/comment attachments, project_id null) keep the original
-- creator-or-admin rule. SELECT/INSERT are untouched (reader-can-attach stays).

-- Postgres (runs):

-- ---- helper: is the caller an admin, or Owner/PM of any department on this project? ----
-- definer -> bypasses RLS so it can read project_department without policy recursion.
create or replace function public.is_project_boss(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
    or exists (
      select 1 from public.project_department pd
      where pd.project_id = p_project_id
        and public.is_dept_boss(pd.department_id)
    )
$$;

-- revoke from anon too: Supabase default-grants EXECUTE to anon on new public
-- functions, which `revoke ... from public` does not strip (mirrors 24_files.sql).
revoke all on function public.is_project_boss(uuid) from public, anon;
grant execute on function public.is_project_boss(uuid) to authenticated;

-- ---- replace the file UPDATE / DELETE policies ----
-- project files (project_id set): admin or a project dept-boss.
-- non-project files (project_id null): the file's creator or an admin (unchanged).
drop policy if exists file_update on public.file;
create policy file_update on public.file for update to authenticated
  using (
    org_id = public.current_org_id() and (
      public.is_admin()
      or (project_id is not null and public.is_project_boss(project_id))
      or (project_id is null and created_by = public.current_profile_id())
    )
  )
  with check (
    org_id = public.current_org_id() and (
      public.is_admin()
      or (project_id is not null and public.is_project_boss(project_id))
      or (project_id is null and created_by = public.current_profile_id())
    )
  );

drop policy if exists file_delete on public.file;
create policy file_delete on public.file for delete to authenticated
  using (
    org_id = public.current_org_id() and (
      public.is_admin()
      or (project_id is not null and public.is_project_boss(project_id))
      or (project_id is null and created_by = public.current_profile_id())
    )
  );

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — row-level security policies and SECURITY DEFINER helpers are Postgres-only.
   In a ClickHouse pipeline this manage-permission becomes an application-side
   WHERE filter / authorization check before issuing the mutation. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore the original creator-or-admin policies from migration 24:
   drop policy if exists file_update on public.file;
   create policy file_update on public.file for update to authenticated
     using      (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()))
     with check (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()));
   drop policy if exists file_delete on public.file;
   create policy file_delete on public.file for delete to authenticated
     using (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()));
   drop function if exists public.is_project_boss(uuid); */
