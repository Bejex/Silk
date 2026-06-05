-- 7_collab.sql
-- Cross-department hand-offs (+ their message thread) and task comments.

-- Postgres (runs):
create table public.handoff (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organization(id) on delete cascade,
  project_id         uuid not null references public.project(id) on delete cascade,
  from_department_id uuid not null references public.department(id) on delete restrict,
  to_department_id   uuid not null references public.department(id) on delete restrict,
  source_task_id     uuid references public.task(id) on delete set null,
  target_task_id     uuid references public.task(id) on delete set null,
  kind               public.handoff_kind not null,
  status             public.handoff_status not null default 'pending',
  title              text not null,
  note               text,
  created_by         uuid references public.profile(id) on delete set null,
  resolved_by        uuid references public.profile(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  resolved_at        timestamptz
);
alter table public.handoff enable row level security;
create index handoff_to_idx on public.handoff(to_department_id, status);
create index handoff_from_idx on public.handoff(from_department_id, status);
create index handoff_project_idx on public.handoff(project_id);
create trigger handoff_set_updated_at before update on public.handoff
  for each row execute function public.set_updated_at();

create table public.handoff_message (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organization(id) on delete cascade,
  handoff_id  uuid not null references public.handoff(id) on delete cascade,
  author_id   uuid references public.profile(id) on delete set null,
  body        text not null,
  is_system   boolean not null default false,
  system_kind text,                 -- approved|rejected|changes (for the system banner line)
  created_at  timestamptz not null default now()
);
alter table public.handoff_message enable row level security;
create index handoff_message_idx on public.handoff_message(handoff_id, created_at);

create table public.comment (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organization(id) on delete cascade,
  task_id    uuid not null references public.task(id) on delete cascade,
  author_id  uuid references public.profile(id) on delete set null,
  body       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.comment enable row level security;
create index comment_task_idx on public.comment(task_id, created_at);
create trigger comment_set_updated_at before update on public.comment
  for each row execute function public.set_updated_at();

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE handoff (...) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (to_department_id, id);
   -- CREATE TABLE handoff_message (...) ENGINE = MergeTree ORDER BY (handoff_id, created_at);
   -- CREATE TABLE comment (...) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (task_id, created_at); */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop table if exists public.comment;
   drop table if exists public.handoff_message;
   drop table if exists public.handoff; */
