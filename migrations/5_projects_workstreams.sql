-- 5_projects_workstreams.sql
-- Projects, their per-department workstreams (project_department), the dept-level flow
-- edges the prototype draws (workstream_edge), and the server-side task-key generator.
-- (Task-level `dependency` is intentionally deferred to the Phase-2 flow engine — no
-- screen needs it; workstream_edge renders the flow.)

-- Postgres (runs):
create table public.project (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organization(id) on delete cascade,
  key         text not null,
  name        text not null,
  description text,
  created_by  uuid references public.profile(id) on delete set null,
  status      public.project_status not null default 'active',
  health      public.project_health not null default 'on_track',
  start_date  date,
  target_date date,
  task_seq    int not null default 0,            -- per-project counter for task keys
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint project_org_key_key unique (org_id, key)
);
alter table public.project enable row level security;
create index project_org_status_idx on public.project(org_id, status);
create trigger project_set_updated_at before update on public.project
  for each row execute function public.set_updated_at();

create table public.project_department (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organization(id) on delete cascade,
  project_id     uuid not null references public.project(id) on delete cascade,
  department_id  uuid references public.department(id) on delete restrict,   -- null = milestone node
  lead_id        uuid references public.profile(id) on delete set null,
  status         public.workstream_status not null default 'not_started',
  stage_index    int not null default 0,
  parallel_group int,
  is_milestone   boolean not null default false,
  milestone_label text,
  milestone_date  date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint pd_project_dept_key unique (project_id, department_id),
  constraint pd_milestone_or_dept check (is_milestone or department_id is not null)
);
alter table public.project_department enable row level security;
create index pd_project_idx on public.project_department(project_id);
create index pd_department_idx on public.project_department(department_id);
create index pd_stage_idx on public.project_department(project_id, stage_index);
create trigger pd_set_updated_at before update on public.project_department
  for each row execute function public.set_updated_at();

create table public.workstream_edge (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organization(id) on delete cascade,
  project_id uuid not null references public.project(id) on delete cascade,
  from_pd_id uuid not null references public.project_department(id) on delete cascade,
  to_pd_id   uuid not null references public.project_department(id) on delete cascade,
  kind       public.handoff_kind not null,
  created_at timestamptz not null default now(),
  constraint we_unique unique (from_pd_id, to_pd_id),
  constraint we_no_self check (from_pd_id <> to_pd_id)
);
alter table public.workstream_edge enable row level security;
create index we_project_idx on public.workstream_edge(project_id);
create index we_to_idx on public.workstream_edge(to_pd_id);

-- Atomic per-project task-key generator: increments the counter, returns "KEY-N".
create or replace function public.next_task_key(p_project uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_key text; v_seq int;
begin
  update public.project set task_seq = task_seq + 1
    where id = p_project returning key, task_seq into v_key, v_seq;
  if v_key is null then raise exception 'project % not found', p_project; end if;
  return v_key || '-' || v_seq::text;
end $$;
revoke all on function public.next_task_key(uuid) from public;
grant execute on function public.next_task_key(uuid) to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE project (...) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (org_id, id);
   -- CREATE TABLE project_department (...) ENGINE = ReplacingMergeTree(updated_at)
   --   ORDER BY (project_id, id);
   -- CREATE TABLE workstream_edge (...) ENGINE = MergeTree ORDER BY (project_id, from_pd_id, to_pd_id);
   -- next_task_key is a Postgres function (atomic counter) — no ClickHouse equivalent. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.next_task_key(uuid);
   drop table if exists public.workstream_edge;
   drop table if exists public.project_department;
   drop table if exists public.project; */
