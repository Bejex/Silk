-- 42_restore_project_boss.sql
-- Broaden who may restore an older file version, to match the file Rename/Delete
-- permissions that migration 38 already established.
--
-- Background: restore_file_version (migration 24) authorized only the file's creator
-- or an admin. But project files are uploaded by many people, so a department boss
-- (Owner/PM of a dept on the project) — who CAN already rename/delete the file after
-- migration 38 via is_project_boss() — could not restore one of its versions, and the
-- Restore button silently did nothing. Decision: for project-scoped files, allow an
-- Admin or any project dept-boss; non-project files (project_id null) keep the original
-- creator-or-admin rule. SECURITY DEFINER + signature/grants are unchanged.

-- Postgres (runs):

create or replace function public.restore_file_version(p_version uuid)
returns public.file
language plpgsql security definer set search_path = '' as $$
declare
  v_file    uuid;
  v_project uuid;
  v_creator uuid;
  v_row     public.file;
begin
  select fv.file_id into v_file from public.file_version fv where fv.id = p_version;
  if v_file is null then
    raise exception 'file_version % not found', p_version;
  end if;

  select f.project_id, f.created_by into v_project, v_creator
  from public.file f where f.id = v_file;

  if not (
    public.can_read_file(v_file)
    and (
      public.is_admin()
      or (v_project is not null and public.is_project_boss(v_project))
      or (v_project is null and v_creator = public.current_profile_id())
    )
  ) then
    raise exception 'not authorized to restore version on file %', v_file;
  end if;

  update public.file set current_version_id = p_version, updated_at = now()
  where id = v_file
  returning * into v_row;

  return v_row;
end $$;

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- N/A — SECURITY DEFINER authorization RPCs are Postgres-only. In a ClickHouse
-- pipeline this becomes an application-side permission check (admin OR project boss
-- OR creator) before repointing the file's current_version_id.

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore the migration-24 creator-or-admin rule:
   create or replace function public.restore_file_version(p_version uuid)
   returns public.file
   language plpgsql security definer set search_path = '' as $$
   declare
     v_file uuid;
     v_row  public.file;
   begin
     select fv.file_id into v_file from public.file_version fv where fv.id = p_version;
     if v_file is null then
       raise exception 'file_version % not found', p_version;
     end if;
     if not (
       public.can_read_file(v_file)
       and (public.is_admin()
            or exists (select 1 from public.file f
                       where f.id = v_file and f.created_by = public.current_profile_id()))
     ) then
       raise exception 'not authorized to restore version on file %', v_file;
     end if;
     update public.file set current_version_id = p_version, updated_at = now()
     where id = v_file
     returning * into v_row;
     return v_row;
   end $$; */
