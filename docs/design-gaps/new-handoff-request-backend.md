# Design gap — New hand-off request (composer) backend

**Design:** `Orbit New Hand-off Request.html` (centered modal composer on a dim scrim).
**Status:** UI implemented (`src/components/HandoffComposer.tsx`, `.scr-scrim`/`.scr-modal`), mounted
globally in the app shell and opened via the `orbit:new-handoff` window event.

## What the design assumed
A focused composer opened from the ⌘K "New hand-off request" action or from a task: a From → To routing
row (From prefilled as the current department `.dept` chip → `.fedge` arrow → a To `.dd` dropdown of
departments with color swatches); a **Hand-off vs Approval gate** segmented control with a helper line;
an optional searchable **linked task** picker (mono key + title); a **Title** and optional **Note**; and
a footer hint + **Send request / Send for approval**. No backend was specified.

## What we built
- `useCreateHandoff` inserts a `pending` `handoff` (RLS: `is_admin()` or `is_dept_boss(from_department_id)`).
  Routing trigger `handoff_notify_created` (migration 16) then notifies the **target department's Owners/PMs**
  (`type=handoff`, `action=true`) so it lands in their Hand-off Inbox + bell.
- `handoff.project_id` made **nullable** (migration `15_handoff_project_nullable.sql`) so the composer's
  "linked task is optional" matches the schema: with a task, `project_id`/`target_task_id` come from it;
  without one, it's a pure department → department routing/approval. The inbox already renders a missing
  project as "—".
- **From-department resolution:** admins may send from any department; everyone else only from departments
  where they're Owner/PM. One option → a fixed `.dept` chip; several → a small dropdown.
- **Triggers:** the ⌘K "New hand-off request" quick action and the Hand-off Inbox header "New request"
  button both dispatch `orbit:new-handoff`.

## Missing parts / deferred (documented, not invented)
1. **Task-detail trigger not wired.** The composer accepts a preselected task via the event detail
   (`openHandoffComposer({ taskId })`), but the Task slide-over has no "Request hand-off" button yet
   (that screen is owned by `Orbit Task Detail.html`). Add the button there to pass the current task.
2. **Opening note stored on `handoff.note`.** The composer's Note is saved to `handoff.note` (shown in the
   inbox "What's asked" panel). No separate opening `handoff_message` is created; if a threaded opening
   message is wanted, insert one author message on create.
3. **No "withdraw" path from the composer.** Hand-offs are audit records (no DELETE policy); withdrawing
   is a status change handled in the inbox, not here.
