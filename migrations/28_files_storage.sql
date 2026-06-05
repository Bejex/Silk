-- 28_files_storage.sql
-- Storage bucket + RLS for the files feature (24_files.sql). Mirrors the structure of
-- 13_branding_storage.sql, but the bucket is PRIVATE and every object is authorized
-- per-file by parsing its path. Path convention (set by allocate_file_version):
--   <org_id>/<parent_type>/<parent_id>/<file_id>/v<n>__<name>
-- so the file_id is the 4th segment: split_part(name,'/',4)::uuid.
--
-- RECORD-THEN-UPLOAD: the file_version row (with its storage_path) is created first by
-- the definer RPC, so the INSERT/UPDATE policies require a matching, already-authorized
-- file_version row for this exact path — that row also pins org/parent. Downloads use
-- createSignedUrl, so SELECT permits reading objects whose file the caller can_read_file.

-- Postgres (runs):

insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;

-- NOTE: the object key is referenced as `objects.name` (NOT bare `name`): the EXISTS join
-- pulls in public.file which also has a `name` column, so an unqualified `name` would bind
-- to the filename instead of the storage object key. (See migration 30 — this was a bug fix.)
-- Every policy joins file_version -> file and PINS the file's org_id to the caller's org.
-- This org guard is essential: can_read_file() short-circuits to TRUE for admin/shareholder
-- (is_admin_or_shareholder checks only the caller's OWN role, not the target's org), so
-- without the org pin a governance user of org A could reach org B's raw bytes. The bytes
-- must be no more reachable than the metadata in 24_files.sql (which is org-scoped).

-- SELECT: createSignedUrl + listing. Read the object iff it belongs to the caller's org and
-- the caller can read its file.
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

-- INSERT: the allocated file_version row for this exact path must already exist (record-
-- then-upload), be in the caller's org, and the caller must be able to read its file.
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

-- UPDATE: same predicate as INSERT (allows re-PUT of the same allocated path).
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

-- DELETE: in the caller's org, and only an admin or the parent file's creator.
create policy "files delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1
      from public.file_version fv
      join public.file f on f.id = fv.file_id
      where fv.storage_path = objects.name
        and f.org_id = public.current_org_id()
        and (public.is_admin() or f.created_by = public.current_profile_id())
    )
  );

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — Supabase Storage buckets and storage.objects RLS are Postgres/Supabase-only. */

/* DOWN (reference only — DO NOT UNCOMMENT; deleting storage needs explicit approval):
   drop policy if exists "files delete" on storage.objects;
   drop policy if exists "files update" on storage.objects;
   drop policy if exists "files insert" on storage.objects;
   drop policy if exists "files read"   on storage.objects;
   -- delete from storage.buckets where id = 'files';  -- only if empty */
