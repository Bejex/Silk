-- 30_fix_files_storage_name_collision.sql
-- BUGFIX for 28_files_storage.sql. The four `files` bucket policies compared
-- `fv.storage_path = name`, intending `name` to be the storage.objects object key. But the
-- EXISTS subquery joins `public.file`, which ALSO has a `name` column, so the unqualified
-- `name` bound to `file.name` (the bare filename, e.g. 'spec.pdf') instead of the object key
-- (the full storage path). `file_version.storage_path` (a full path) never equals a bare
-- filename, so EXISTS was always false and EVERY upload/read/update/delete on the `files`
-- bucket was rejected by RLS. Fix: qualify the outer reference as `objects.name`.
-- (28's source has been corrected too; this migration repairs already-applied environments.)

-- Postgres (runs):
drop policy if exists "files read"   on storage.objects;
drop policy if exists "files insert" on storage.objects;
drop policy if exists "files update" on storage.objects;
drop policy if exists "files delete" on storage.objects;

create policy "files read" on storage.objects for select to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1 from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and public.can_read_file(fv.file_id)
    )
  );

create policy "files insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'files'
    and exists (
      select 1 from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and public.can_read_file(fv.file_id)
    )
  );

create policy "files update" on storage.objects for update to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1 from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and public.can_read_file(fv.file_id)
    )
  )
  with check (
    bucket_id = 'files'
    and exists (
      select 1 from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and public.can_read_file(fv.file_id)
    )
  );

create policy "files delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1 from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and (public.is_admin() or f.created_by = public.current_profile_id())
    )
  );

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — storage.objects RLS is Postgres/Supabase-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- revert to the (buggy) 28 form; not recommended. */
