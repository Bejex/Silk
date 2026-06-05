-- 24_files.sql
-- Files + versioning. A `file` is the LOGICAL document attached to a parent (task /
-- project / message / comment, polymorphic — no FK, mirrors notification.scope_id);
-- a `file_version` is one uploaded revision. Re-uploading the same name under the same
-- parent versions the same logical file (unique on parent + lower(name)) and repoints
-- file.current_version_id at the new revision.
--
-- Permission model (CONFIRMED): READER-CAN-ATTACH — anyone who can READ a parent may
-- attach/version files to it; DELETE/RENAME is restricted to the file's creator or an
-- admin. Storage uses RECORD-THEN-UPLOAD: allocate_file_version() (definer, atomic)
-- creates the file + file_version rows and returns the storage_path; the client then
-- uploads bytes to that exact path. storage.objects RLS (migration 28) is a strict
-- function of the already-authorized file_version row. Downloads use createSignedUrl,
-- so storage SELECT RLS reads objects whose file the caller can_read_file.

-- Postgres (runs):

-- ---- file: the logical document ----
create table public.file (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organization(id) on delete cascade,
  parent_type        text not null check (parent_type in ('task','project','message','comment')),
  parent_id          uuid not null,                 -- POLYMORPHIC (no FK; mirrors notification.scope_id)
  project_id         uuid references public.project(id) on delete cascade,  -- denormalized for the project Files tab (nullable)
  name               text not null,
  current_version_id uuid,                          -- FK added AFTER file_version exists (avoids circular FK)
  created_by         uuid references public.profile(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
alter table public.file enable row level security;
-- re-uploading the same name under the same parent versions the SAME logical file
create unique index file_parent_name_uniq on public.file (parent_type, parent_id, lower(name));
create index file_project_idx on public.file (project_id);
create index file_parent_idx  on public.file (parent_type, parent_id);
create trigger file_set_updated_at before update on public.file
  for each row execute function public.set_updated_at();

-- ---- file_version: one uploaded revision ----
create table public.file_version (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organization(id) on delete cascade,
  file_id      uuid not null references public.file(id) on delete cascade,
  version_no   int  not null,
  storage_path text not null unique,
  size_bytes   bigint,
  mime_type    text,
  uploaded_by  uuid references public.profile(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint file_version_no_uniq unique (file_id, version_no)
);
alter table public.file_version enable row level security;
create index file_version_file_idx on public.file_version (file_id);

-- now that file_version exists, close the circular reference: file.current_version_id
-- points at the current revision (set null if that revision is hard-deleted)
alter table public.file
  add constraint file_current_version_fk
  foreign key (current_version_id) references public.file_version(id) on delete set null;

-- ---- read helper: resolve the parent and apply its existing visibility rule ----
-- definer -> bypasses RLS -> no policy recursion. Returns false if the file or its
-- parent is gone.
create or replace function public.can_read_file(f uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.file fl
    where fl.id = f
      and (
        case fl.parent_type
          when 'task'    then public.can_read_workstream(public.task_pd(fl.parent_id))
          when 'project' then public.can_read_project(fl.parent_id)
          when 'comment' then public.can_read_workstream(
                                public.task_pd((select c.task_id from public.comment c where c.id = fl.parent_id)))
          when 'message' then public.can_read_conversation(
                                (select m.conversation_id from public.message m where m.id = fl.parent_id))
          else false
        end
      )
  )
$$;

-- ---- attach helper: same parent resolution, but taking the parent DIRECTLY so the
-- allocate RPC can authorize BEFORE the file row exists (reader-can-attach gate). ----
create or replace function public.can_attach_to(p_parent_type text, p_parent_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_parent_type
    when 'task'    then public.can_read_workstream(public.task_pd(p_parent_id))
    when 'project' then public.can_read_project(p_parent_id)
    when 'comment' then public.can_read_workstream(
                          public.task_pd((select c.task_id from public.comment c where c.id = p_parent_id)))
    when 'message' then public.can_read_conversation(
                          (select m.conversation_id from public.message m where m.id = p_parent_id))
    else false
  end
$$;

-- revoke from anon too: Supabase default-grants EXECUTE to anon on new public functions,
-- which `revoke ... from public` does not strip (mirrors 21_lockdown / 25_chat_rls).
revoke all on function public.can_read_file(uuid), public.can_attach_to(text, uuid)
  from public, anon;
grant execute on function public.can_read_file(uuid), public.can_attach_to(text, uuid)
  to authenticated;

-- ---- allocate RPC (RECORD-THEN-UPLOAD): atomically find-or-create the logical file,
-- append a new version row, repoint current_version_id, and return the new version so the
-- client knows the storage_path to PUT bytes to. SECURITY DEFINER so it can write the
-- circular pointer + version rows in one transaction; gated up-front by can_attach_to. ----
create or replace function public.allocate_file_version(
  p_parent_type text,
  p_parent_id   uuid,
  p_project_id  uuid,
  p_name        text,
  p_size        bigint,
  p_mime        text
) returns public.file_version
language plpgsql security definer set search_path = '' as $$
declare
  v_org   uuid := public.current_org_id();
  v_actor uuid := public.current_profile_id();
  v_file  uuid;
  v_no    int;
  v_path  text;
  v_row   public.file_version;
begin
  -- reader-can-attach gate
  if not public.can_attach_to(p_parent_type, p_parent_id) then
    raise exception 'not authorized to attach to % %', p_parent_type, p_parent_id;
  end if;

  -- serialize concurrent uploads of the same (parent, name): without this, two callers can
  -- both find no file and both insert (unique violation), or read the same max(version_no)
  -- and collide on unique(file_id, version_no). A txn-scoped advisory lock makes them queue.
  perform pg_advisory_xact_lock(hashtext(p_parent_type || ':' || p_parent_id::text || ':' || lower(p_name)));

  -- find-or-create the logical file for (parent, lower(name)) in the caller's org
  select fl.id into v_file
  from public.file fl
  where fl.parent_type = p_parent_type
    and fl.parent_id   = p_parent_id
    and lower(fl.name) = lower(p_name);

  if v_file is null then
    insert into public.file (org_id, parent_type, parent_id, project_id, name, created_by)
      values (v_org, p_parent_type, p_parent_id, p_project_id, p_name, v_actor)
      returning id into v_file;
  end if;

  -- next version number for this file
  select coalesce(max(version_no), 0) + 1 into v_no
  from public.file_version where file_id = v_file;

  -- storage_path segments: 1=org_id 2=parent_type 3=parent_id 4=file_id 5=v<n>__name
  v_path := v_org || '/' || p_parent_type || '/' || p_parent_id || '/' || v_file
            || '/v' || v_no || '__' || p_name;

  insert into public.file_version (org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by)
    values (v_org, v_file, v_no, v_path, p_size, p_mime, v_actor)
    returning * into v_row;

  update public.file set current_version_id = v_row.id, updated_at = now()
  where id = v_file;

  return v_row;
end $$;

-- ---- restore RPC: repoint the parent file at an older version (creator/admin only) ----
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
end $$;

revoke all on function
  public.allocate_file_version(text, uuid, uuid, text, bigint, text),
  public.restore_file_version(uuid)
  from public, anon;
grant execute on function
  public.allocate_file_version(text, uuid, uuid, text, bigint, text),
  public.restore_file_version(uuid)
  to authenticated;

-- ---- RLS policies ----
-- Reads follow the parent. The allocate RPC is definer and bypasses RLS, but we keep a
-- sane direct-insert policy (reader-can-attach). Rename / current_version repoint and
-- delete are restricted to the file's creator or an admin.
create policy file_select on public.file for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_file(id));
create policy file_insert on public.file for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and created_by = public.current_profile_id()
    and public.can_attach_to(parent_type, parent_id)
  );
create policy file_update on public.file for update to authenticated
  using      (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()))
  with check (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()));
create policy file_delete on public.file for delete to authenticated
  using (org_id = public.current_org_id() and (created_by = public.current_profile_id() or public.is_admin()));

-- Versions follow their file's readability. Inserts are reader-can-attach (author-stamped);
-- deletes are restricted to admin or the parent file's creator.
create policy file_version_select on public.file_version for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_file(file_id));
create policy file_version_insert on public.file_version for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and uploaded_by = public.current_profile_id()
    and public.can_read_file(file_id)
  );
create policy file_version_delete on public.file_version for delete to authenticated
  using (
    org_id = public.current_org_id()
    and (
      public.is_admin()
      or exists (select 1 from public.file f
                 where f.id = file_id and f.created_by = public.current_profile_id())
    )
  );

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE file (
   --   id UUID, org_id UUID, parent_type Enum8('task'=1,'project'=2,'message'=3,'comment'=4),
   --   parent_id UUID, project_id Nullable(UUID), name String, current_version_id Nullable(UUID),
   --   created_by Nullable(UUID), created_at DateTime64(3), updated_at DateTime64(3)
   -- ) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (parent_type, parent_id, id);
   -- CREATE TABLE file_version (
   --   id UUID, org_id UUID, file_id UUID, version_no UInt32, storage_path String,
   --   size_bytes Nullable(Int64), mime_type Nullable(String), uploaded_by Nullable(UUID),
   --   created_at DateTime64(3)
   -- ) ENGINE = ReplacingMergeTree(created_at) ORDER BY (file_id, version_no);
   -- RLS, the can_read_file/can_attach_to helpers, and the allocate/restore RPCs are
   -- Postgres-only; in a ClickHouse pipeline visibility becomes query-layer WHERE filters
   -- and version allocation becomes an application-side insert. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop policy if exists file_version_delete on public.file_version;
   drop policy if exists file_version_insert on public.file_version;
   drop policy if exists file_version_select on public.file_version;
   drop policy if exists file_delete on public.file;
   drop policy if exists file_update on public.file;
   drop policy if exists file_insert on public.file;
   drop policy if exists file_select on public.file;
   drop function if exists public.restore_file_version(uuid);
   drop function if exists public.allocate_file_version(text, uuid, uuid, text, bigint, text);
   drop function if exists public.can_attach_to(text, uuid);
   drop function if exists public.can_read_file(uuid);
   alter table public.file drop constraint if exists file_current_version_fk;
   drop table if exists public.file_version;
   drop table if exists public.file; */
