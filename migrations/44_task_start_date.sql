-- 44_task_start_date.sql
-- Give every task a START date so the Project Timeline (Gantt) can draw a real span.
--
-- Background: task has always carried due_date (the bar's END) but no start, so a
-- horizontal Gantt bar had nothing to anchor its left edge to. This adds a nullable
-- start_date and backfills existing rows from created_at::date (the day the task was
-- opened) so the timeline shows sensible spans immediately. Additive + non-destructive:
-- a new nullable column + an UPDATE that only fills the NULLs it just created. No RLS
-- change — start_date is covered by the existing task row policies.

-- Postgres (runs):

alter table public.task add column start_date date;

-- Backfill: fill the just-created NULLs only (idempotent — re-running touches nothing,
-- since the second pass finds no NULLs). Clamp to due_date so a bar never ends before it
-- begins for tasks whose due_date predates their created_at.
update public.task
   set start_date = least(created_at::date, coalesce(due_date, created_at::date))
 where start_date is null;

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- ALTER TABLE task ADD COLUMN start_date Nullable(Date);
-- ALTER TABLE task UPDATE start_date = least(toDate(created_at), coalesce(due_date, toDate(created_at)))
--   WHERE start_date IS NULL;   -- ClickHouse mutation; runs async, not transactional

/* DOWN (reference only — DO NOT UNCOMMENT):
   alter table public.task drop column if exists start_date; */
