-- 6_tasks.sql
-- Activity (audit trail / assignment history) created first because task triggers write
-- to it. Then task, its server-assigned key, its activity triggers, and checklist_item.

-- Postgres (runs):
create table public.activity (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organization(id) on delete cascade,
  scope      public.activity_scope not null,
  scope_id   uuid not null,                 -- polymorphic (task/handoff/project id); no FK
  actor_id   uuid references public.profile(id) on delete set null,
  type       text not null,                 -- created|assigned|reassigned|status_changed|approved|...
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.activity enable row level security;
create index activity_scope_idx on public.activity(scope, scope_id, created_at desc);
create index activity_org_idx on public.activity(org_id, created_at desc);

-- caller's profile id (for activity actor stamping); null when no session (seed)
create or replace function public.current_profile_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profile p where p.user_id = auth.uid()
$$;
revoke all on function public.current_profile_id() from public;
grant execute on function public.current_profile_id() to authenticated;

create table public.task (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references public.organization(id) on delete cascade,
  project_id            uuid not null references public.project(id) on delete cascade,
  project_department_id uuid not null references public.project_department(id) on delete cascade,
  key                   text not null,
  title                 text not null,
  description           text,                  -- markdown
  status                public.task_status not null default 'todo',
  priority              public.task_priority not null default 'med',
  assignee_id           uuid references public.profile(id) on delete set null,
  reporter_id           uuid references public.profile(id) on delete set null,
  due_date              date,
  position              numeric not null default 0,   -- fractional rank for drag-drop
  locked                boolean not null default false, -- flow-engine owned; never set by hand
  labels                text[] not null default '{}',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint task_org_key_key unique (org_id, key)
);
alter table public.task enable row level security;
create index task_board_idx on public.task(project_department_id, status, position);
create index task_assignee_idx on public.task(assignee_id, status);
create index task_project_idx on public.task(project_id);
create trigger task_set_updated_at before update on public.task
  for each row execute function public.set_updated_at();

-- assign a key on insert when the client didn't supply one
create or replace function public.task_assign_key()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.key is null or new.key = '' then
    new.key := public.next_task_key(new.project_id);
  end if;
  return new;
end $$;
create trigger task_set_key before insert on public.task
  for each row execute function public.task_assign_key();

-- write assignment/status history into activity (PRD: assignment history IS activity)
create or replace function public.task_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := public.current_profile_id();
begin
  if tg_op = 'INSERT' then
    insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
      values (new.org_id, 'task', new.id, coalesce(v_actor, new.reporter_id), 'created',
              jsonb_build_object('title', new.title));
    if new.assignee_id is not null then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'assigned',
                jsonb_build_object('to', new.assignee_id));
    end if;
  elsif tg_op = 'UPDATE' then
    if new.assignee_id is distinct from old.assignee_id then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'reassigned',
                jsonb_build_object('from', old.assignee_id, 'to', new.assignee_id));
    end if;
    if new.status is distinct from old.status then
      insert into public.activity(org_id, scope, scope_id, actor_id, type, payload)
        values (new.org_id, 'task', new.id, v_actor, 'status_changed',
                jsonb_build_object('from', old.status, 'to', new.status));
    end if;
  end if;
  return new;
end $$;
create trigger task_activity_aiu after insert or update on public.task
  for each row execute function public.task_activity();

create table public.checklist_item (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organization(id) on delete cascade,
  task_id     uuid not null references public.task(id) on delete cascade,
  body        text not null,
  done        boolean not null default false,
  assignee_id uuid references public.profile(id) on delete set null,
  position    numeric not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.checklist_item enable row level security;
create index checklist_task_idx on public.checklist_item(task_id, position);
create trigger checklist_set_updated_at before update on public.checklist_item
  for each row execute function public.set_updated_at();

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE activity (id UUID, org_id UUID, scope Enum8(...), scope_id UUID,
   --   actor_id Nullable(UUID), type String, payload String, created_at DateTime64(3))
   --   ENGINE = MergeTree ORDER BY (scope, scope_id, created_at);
   -- CREATE TABLE task (...) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (project_department_id, id);
   -- CREATE TABLE checklist_item (...) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (task_id, id);
   -- Triggers/functions are Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop table if exists public.checklist_item;
   drop trigger if exists task_activity_aiu on public.task;
   drop trigger if exists task_set_key on public.task;
   drop function if exists public.task_activity(), public.task_assign_key();
   drop table if exists public.task;
   drop function if exists public.current_profile_id();
   drop table if exists public.activity; */
