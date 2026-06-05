-- 36_subtasks_multiassign.sql
-- Finer assignment granularity for PMs (and bosses):
--   * SUB-TASKS: a task may have a parent_task_id, exactly ONE level deep, living in the SAME
--     project workstream as its parent (so the board/RLS stay coherent). A one-level guard
--     trigger enforces this (a CHECK can't subquery the parent).
--   * MULTI-ASSIGNEE: an additive `task_assignee` junction lets a single (sub-)task be assigned
--     to several people. `task.assignee_id` STAYS the primary assignee so the board card, My
--     Work, and the task_activity notification path keep working unchanged; the junction holds
--     the additional collaborators. Collaborators come from the SAME department (the AssigneePicker
--     already scopes to the workstream dept), so the existing `can_read_workstream` read predicate
--     already covers them — no widening of task_select needed.
--
-- Write rights are unchanged: a PM is already is_dept_boss, so task_ins/task_upd already let PMs
-- create and assign tasks. This migration is schema + junction + participation wiring only — no
-- new write policy. Adding a junction collaborator also makes them a project participant
-- (migration 35), so they can see the project.
--
-- Additive + non-destructive: new column (nullable) + new table + guards/triggers.

-- Postgres (runs):

-- ---- sub-tasks: one-level parent pointer ----
alter table public.task add column parent_task_id uuid references public.task(id) on delete cascade;
create index task_parent_idx on public.task(parent_task_id);

-- one-level + same-workstream guard (definer: reads the parent row past RLS without recursion)
create or replace function public.task_parent_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_parent public.task;
begin
  if new.parent_task_id is null then
    return new;
  end if;
  if new.parent_task_id = new.id then
    raise exception 'a task cannot be its own parent';
  end if;
  select * into v_parent from public.task where id = new.parent_task_id;
  if v_parent.id is null then
    raise exception 'parent task % not found', new.parent_task_id;
  end if;
  if v_parent.parent_task_id is not null then
    raise exception 'sub-tasks are one level deep (the chosen parent is itself a sub-task)';
  end if;
  if v_parent.project_id is distinct from new.project_id
     or v_parent.project_department_id is distinct from new.project_department_id then
    raise exception 'a sub-task must live in the same project workstream as its parent';
  end if;
  return new;
end $$;
revoke execute on function public.task_parent_guard() from public, anon, authenticated;
create trigger task_parent_guard_biu before insert or update on public.task
  for each row execute function public.task_parent_guard();

-- ---- multi-assignee junction (additive; assignee_id remains the primary) ----
create table public.task_assignee (
  task_id    uuid not null references public.task(id) on delete cascade,
  profile_id uuid not null references public.profile(id) on delete cascade,
  org_id     uuid not null references public.organization(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, profile_id)
);
create index task_assignee_profile_idx on public.task_assignee(profile_id);
alter table public.task_assignee enable row level security;

-- reads follow the task's workstream; add/remove gated by the same write predicate that lets a
-- boss/PM assign. No UPDATE (membership rows are add/remove only).
create policy task_assignee_select on public.task_assignee for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_workstream(public.task_pd(task_id)));
create policy task_assignee_insert on public.task_assignee for insert to authenticated
  with check (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));
create policy task_assignee_delete on public.task_assignee for delete to authenticated
  using (org_id = public.current_org_id() and public.can_write_workstream(public.task_pd(task_id)));

-- adding a collaborator makes them a project participant (so they can see the project)
create or replace function public.task_assignee_participant_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_project uuid;
begin
  select project_id into v_project from public.task where id = new.task_id;
  if v_project is not null then
    insert into public.project_participant (project_id, profile_id, org_id, source)
      values (v_project, new.profile_id, new.org_id, 'explicit')
      on conflict (project_id, profile_id) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.task_assignee_participant_sync() from public, anon, authenticated;
create trigger task_assignee_participant_ai after insert on public.task_assignee
  for each row execute function public.task_assignee_participant_sync();

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- ALTER TABLE task ADD COLUMN parent_task_id Nullable(UUID);
   -- CREATE TABLE task_assignee (
   --   task_id UUID, profile_id UUID, org_id UUID, created_at DateTime64(3)
   -- ) ENGINE = ReplacingMergeTree(created_at) ORDER BY (task_id, profile_id);
   -- The one-level guard, RLS, and participation trigger are Postgres-only; in a ClickHouse
   -- pipeline the parent-depth check and participation fan-out run application-side. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists task_assignee_participant_ai on public.task_assignee;
   drop function if exists public.task_assignee_participant_sync();
   drop policy if exists task_assignee_delete on public.task_assignee;
   drop policy if exists task_assignee_insert on public.task_assignee;
   drop policy if exists task_assignee_select on public.task_assignee;
   drop table if exists public.task_assignee;
   drop trigger if exists task_parent_guard_biu on public.task;
   drop function if exists public.task_parent_guard();
   drop index if exists public.task_parent_idx;
   alter table public.task drop column if exists parent_task_id; */
