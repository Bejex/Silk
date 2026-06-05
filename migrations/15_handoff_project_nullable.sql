-- 15_handoff_project_nullable.sql
-- The "New hand-off request" composer makes the linked task optional and has no project
-- field, so a request can be a pure department -> department routing/approval with no
-- project context. handoff.project_id was NOT NULL; relax it. The FK (on delete cascade)
-- stays, target_task_id/source_task_id are already nullable, and the Hand-off Inbox
-- already renders a missing project as "—". Additive + non-destructive.

-- Postgres (runs):
alter table public.handoff alter column project_id drop not null;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- ALTER TABLE handoff MODIFY COLUMN project_id Nullable(UUID);  -- CH column nullability change */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- Only reversible if no project-less hand-offs exist:
   -- alter table public.handoff alter column project_id set not null; */
