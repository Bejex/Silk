-- 35_project_visibility.sql
-- Role-based PROJECT-LIST visibility (PRD §10 refinement). Until now `project_select` was
-- `org_id = current_org_id()` — every org user saw every project row, and only the workstream
-- detail (project_department / task) was dept-scoped. We narrow the project row itself:
--
--   * Admin / Shareholder  -> every project (governance view).
--   * Department OWNER      -> every project where a department they OWN is a (non-milestone)
--                             workstream — the whole-department portfolio.
--   * PM / Member           -> only projects they PARTICIPATE in, now OR in the past.
--
-- "Participation" is materialized in `project_participant`, an APPEND-ONLY membership table
-- written by a SECURITY DEFINER trigger whenever a task's assignee_id / reporter_id is set
-- (and by the task_assignee trigger in migration 36). Rows are never deleted, so reassigning
-- someone away from their last task keeps "participated in the past" true. Visibility flows
-- through a new `can_see_project()` helper used ONLY by `project_select`; the shared
-- `can_read_workstream` / `can_read_project` predicates (consumed by files/chat/meetings/
-- comments) are deliberately left untouched to keep the blast radius small. A non-participating
-- same-dept member simply can't see the project row, so there's no in-app path to its board.
--
-- Additive + non-destructive: new table + helper + trigger; one in-place drop+recreate of the
-- `project_select` policy; an idempotent backfill of existing assignees/reporters and of past
-- assignees recovered from the activity audit log.

-- Postgres (runs):

-- ---- participation membership (append-only history; PK makes re-participation idempotent) ----
create table public.project_participant (
  project_id uuid not null references public.project(id) on delete cascade,
  profile_id uuid not null references public.profile(id) on delete cascade,
  org_id     uuid not null references public.organization(id) on delete cascade,
  first_at   timestamptz not null default now(),
  source     text,                              -- 'assignee' | 'reporter' | 'explicit'
  primary key (project_id, profile_id)
);
create index pp_profile_idx on public.project_participant(profile_id);
alter table public.project_participant enable row level security;

-- ---- visibility helper (definer -> bypasses RLS -> no policy recursion) ----
-- admin/shareholder -> all; OWNER of a non-milestone workstream dept -> that project;
-- otherwise (pm/member) -> only where a participation row exists.
create or replace function public.can_see_project(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin_or_shareholder()
    or exists (
      select 1
      from public.project_department pd
      join public.department_member dm on dm.department_id = pd.department_id
      where pd.project_id = p
        and not pd.is_milestone
        and dm.profile_id = public.current_profile_id()
        and dm.dept_role = 'owner'
    )
    or exists (
      select 1 from public.project_participant pp
      where pp.project_id = p and pp.profile_id = public.current_profile_id()
    )
$$;
-- Supabase default-grants EXECUTE to anon on new public functions; strip it (mirrors 24/25).
revoke all on function public.can_see_project(uuid) from public, anon;
grant execute on function public.can_see_project(uuid) to authenticated;

-- ---- population trigger: record assignee + reporter participation on task writes ----
-- Definer so it can write project_participant (clients have no insert policy on it). Upserts
-- with DO NOTHING so the original first_at is preserved across re-assignment.
create or replace function public.project_participant_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.assignee_id is not null then
      insert into public.project_participant (project_id, profile_id, org_id, source)
        values (new.project_id, new.assignee_id, new.org_id, 'assignee')
        on conflict (project_id, profile_id) do nothing;
    end if;
    if new.reporter_id is not null then
      insert into public.project_participant (project_id, profile_id, org_id, source)
        values (new.project_id, new.reporter_id, new.org_id, 'reporter')
        on conflict (project_id, profile_id) do nothing;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.assignee_id is not null and new.assignee_id is distinct from old.assignee_id then
      insert into public.project_participant (project_id, profile_id, org_id, source)
        values (new.project_id, new.assignee_id, new.org_id, 'assignee')
        on conflict (project_id, profile_id) do nothing;
    end if;
    if new.reporter_id is not null and new.reporter_id is distinct from old.reporter_id then
      insert into public.project_participant (project_id, profile_id, org_id, source)
        values (new.project_id, new.reporter_id, new.org_id, 'reporter')
        on conflict (project_id, profile_id) do nothing;
    end if;
  end if;
  return new;
end $$;
-- trigger-only function: no client role needs EXECUTE (runs as owner via the trigger)
revoke execute on function public.project_participant_sync() from public, anon, authenticated;
create trigger project_participant_sync_aiu after insert or update on public.task
  for each row execute function public.project_participant_sync();

-- ---- RLS: you can read participation only for projects you can already see ----
create policy project_participant_select on public.project_participant for select to authenticated
  using (org_id = public.current_org_id() and public.can_see_project(project_id));
-- No INSERT/UPDATE/DELETE policy: rows are written exclusively by definer triggers
-- (mirrors activity / notification).

-- ---- narrow the project row itself ----
drop policy project_select on public.project;
create policy project_select on public.project for select to authenticated
  using (org_id = public.current_org_id() and public.can_see_project(id));

-- ---- backfill participation from current data + the activity audit log ----
-- current assignees
insert into public.project_participant (project_id, profile_id, org_id, source, first_at)
  select project_id, assignee_id, org_id, 'assignee', min(created_at)
  from public.task where assignee_id is not null
  group by project_id, assignee_id, org_id
  on conflict (project_id, profile_id) do nothing;
-- current reporters
insert into public.project_participant (project_id, profile_id, org_id, source, first_at)
  select project_id, reporter_id, org_id, 'reporter', min(created_at)
  from public.task where reporter_id is not null
  group by project_id, reporter_id, org_id
  on conflict (project_id, profile_id) do nothing;
-- PAST participation: people assigned then reassigned away (recovered from activity history).
-- Some legacy/seed activity rows stored a display NAME in payload->>'to', so we only cast
-- values that match the canonical UUID shape (and that resolve to a real profile).
insert into public.project_participant (project_id, profile_id, org_id, source, first_at)
  select project_id, to_id, org_id, 'assignee', min(created_at) from (
    select t.project_id, (a.payload->>'to')::uuid as to_id, a.org_id, a.created_at
    from public.activity a
    join public.task t on t.id = a.scope_id
    where a.scope = 'task'
      and a.type in ('assigned','reassigned')
      and a.payload->>'to' ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  ) v
  where exists (select 1 from public.profile p where p.id = v.to_id)
  group by project_id, to_id, org_id
  on conflict (project_id, profile_id) do nothing;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE project_participant (
   --   project_id UUID, profile_id UUID, org_id UUID,
   --   first_at DateTime64(3), source Nullable(String)
   -- ) ENGINE = ReplacingMergeTree(first_at) ORDER BY (project_id, profile_id);
   -- can_see_project / the participation trigger / RLS are Postgres-only; in a ClickHouse
   -- pipeline visibility becomes a query-layer WHERE (project_id IN <participated>) filter
   -- and participation is maintained by application-side inserts. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop policy if exists project_select on public.project;
   create policy project_select on public.project for select to authenticated
     using (org_id = public.current_org_id());
   drop policy if exists project_participant_select on public.project_participant;
   drop trigger if exists project_participant_sync_aiu on public.task;
   drop function if exists public.project_participant_sync();
   drop function if exists public.can_see_project(uuid);
   drop table if exists public.project_participant; */
