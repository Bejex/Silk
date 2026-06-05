# Claude Design prompts — Project Timeline (Gantt)

> Paste each prompt below into Claude Design **separately** to generate that surface. After each one
> is generated, hand me the fetch instruction and I'll implement the CSS/markup and wire the data
> source noted in the prompt. Together these six specify a new **Project Timeline** — a horizontal
> Gantt chart reached from a project's section navigation — so a boss/Shareholder can see, at a
> glance, *who is doing what, when, and what's blocking what* across a project's departments.
>
> **What we're building (and how it maps to Silk's domain):** the reference is the classic
> MS‑Project Gantt — rows grouped into department swimlanes, a summary bar per group, child task
> bars on a month→week time axis, an assignee name floating above each group bar, and elbow
> connector lines between dependent work. That maps 1:1 onto Silk:
>
> | Gantt concept            | Silk entity                                                                 |
> |--------------------------|-----------------------------------------------------------------------------|
> | Swimlane (group row)     | `project_department` (a **workstream**), grouped/labelled by its department |
> | Name above the group bar | the workstream **lead** (`project_department.lead_id`)                       |
> | Summary/bracket bar      | the workstream's span (earliest task start → latest task due)                |
> | Child bar                | a `task` in that workstream, ordered by `task.position`                      |
> | Nested child bar         | a sub-task (`task.parent_task_id`, one level deep)                           |
> | Bar fill / colour        | `task.status` (todo/doing/review/done) + checklist completion %             |
> | Blocked bar              | `task.locked` (flow-engine owned)                                           |
> | Avatar on the bar        | `task.assignee_id` (+ `task_assignee` collaborators)                         |
> | Connector line           | `workstream_edge` (lane→lane) and `handoff` (`source_task_id`→`target_task_id`) |
> | Diamond milestone        | `project_department.is_milestone` + `milestone_date`/`milestone_label`       |
> | Deadline marker          | `project.target_date` (and range start from `project.start_date`)           |
>
> **Where it lives:** a new project sub-view at `/projects/[key]/timeline`, sitting alongside the
> existing **Board / Files / Activity** project surfaces. The user's ask was "a timeline in the
> sidebar" — there are two sidebars in play and both are designed below: the chart's own **frozen
> left rows panel** (PROMPT 1) and the **nav entry** that opens the view (PROMPT 6).
>
> ### ⚠️ Data prerequisite — read before designing bars
> A Gantt bar needs a **start** and an **end** date. In Silk today, `task` has a `due_date` (the end)
> but **no `start_date`** (confirmed in `migrations/6_tasks.sql`). Engineering will add a nullable
> `task.start_date date` in a follow-up migration so each bar has a real span. **The designs below
> should assume every task has both a `start_date` and a `due_date`** — design the ideal, and we'll
> add the column to feed it. (A task with a due date but no start can render as a single-day marker /
> milestone pip; show that case too.) Likewise, same-department **task-to-task** dependencies are not
> yet stored — today's connector edges come from cross-department **handoffs** and **workstream
> edges**, so PROMPT 3 grounds the connectors in those.
>
> **Global rules for every prompt below** (repeated inside each so they're independently
> copy-pasteable): use the **Orbit/Silk design system** exactly — cool-slate neutrals
> (`--slate-*` / `--surface`, `--surface-muted`, `--surface-sunken`, `--canvas`, `--border`,
> `--border-strong`, `--fg`, `--fg-secondary`, `--fg-muted`, `--fg-soft`), one deep-indigo accent
> (`--accent` `#4338ca`; `--accent-tint`, `--accent-text`, `--ring` for focus), Inter, the radius
> scale (`--r-xs` 4 · `--r-sm` 6 · `--r` 8 · `--r-lg` 12 · `--r-full` pill), a 4px spacing step,
> elevation only on floating things (`--sh-pop` / `--sh-overlay`), lucide icons, and the fixed status
> vocabulary via the `--st-*` token families — **done** = green (`--st-done-*`), **in-progress** =
> blue (`--st-prog-*`), **waiting** = amber (`--st-wait-*`), **blocked** = gray (`--st-block-*`),
> **rejected** = red (`--st-rej-*`), each with `fg`/`bg`/`bd`/`dot`. Reuse only existing components:
> `.btn` (`.btn-primary`/`.btn-secondary`/`.btn-ghost`, `.sm`/`.icon`), `.seg` segmented control
> (`role="tablist"`), `.avatar` (`.xs`/`.sm`/`.lg`), `.badge` + status variants, `.dept` chips, `.dd`
> dropdown/menu, `.empty` empty-state, `.input`, the shell (`.sidebar` + `.topbar`). Introduce **no**
> new colors or patterns. Deliver **light + dark** (dark is `html.dark`), and scope all CSS under a
> new **`.scr-timeline`** root class. The product is **Silk** (no "Orbit" wordmark in any copy).

---

## 1 — Timeline screen layout (the Gantt frame)

Design **"Silk — Project Timeline"** in the Orbit/Silk design system. Specify the full
`/projects/[key]/timeline` screen: a horizontal Gantt with a **frozen left rows panel** and a
**scrollable time-grid canvas**, like the reference (departments as swimlanes, tasks as bars, a
month→week axis). This is the frame only — the bar, connector, axis-control and empty designs come
in later prompts; here, define the skeleton they slot into.

Specify:
- **Two-pane split.** A fixed-width **left rows panel** (the chart's own sidebar) that vertically
  scrolls in sync with the canvas but never scrolls horizontally, and a **right time-grid canvas**
  that scrolls both ways. Define the divider (a single `--border` hairline + a soft scroll shadow on
  the canvas when it's scrolled away from the left edge).
- **Sticky axis header** across the top of the canvas (month band over a week-tick row, `W1–W4`
  per month, like the image), and a sticky **panel header** over the left rows ("Workstreams" /
  count). Both stay pinned while the body scrolls.
- **Grouped rows in the left panel:** a department **swimlane group header** (department name +
  `.dept` chip colour, a collapse `chevron-right`/`chevron-down`, and a small workstream-lead
  `.avatar.xs` + name), then its **task rows** (title, optional status `.badge`, `.avatar.xs`
  assignee, a checklist hint). Sub-tasks indent one level. Groups are **collapsible** — show
  expanded and collapsed states (collapsed = just the summary bar on the canvas).
- **Canvas grid:** faint vertical week gridlines (`--border-subtle`) with stronger month boundaries
  (`--border`), zebra-free; a clear **"today" vertical marker** (a thin `--accent` line with a small
  flag/cap at the top); and bars positioned per row. Bars themselves are PROMPT 2 — here just block
  them in.
- **A top toolbar strip** above both panes (zoom segmented control, department filter, "Today"
  button, range label) — block it in; PROMPT 4 details it.
- Behaviour notes (as annotations, not interactions to build): horizontal scroll moves the canvas +
  axis together; vertical scroll moves left panel + canvas together; the left panel and axis header
  are the two frozen edges.

Show the whole screen populated with **4–5 department swimlanes** (e.g. Planning, Packaging,
Marketing, Sales, Collect Statistics), each with a summary bar and 2–4 task bars spanning roughly
Jan–Apr, so the grouping + time axis read clearly. **Light + dark**, Orbit tokens only, CSS scoped
under the `.scr-timeline` root class.

---

## 2 — Task bar & summary (group) bar

Design **"Silk — Timeline bars"** in the Orbit/Silk design system. Specify the bar component that
sits on the `.scr-timeline` canvas: the individual **task bar**, its **summary/group bar** variant
(the bracket above a swimlane), and the **milestone** marker. Bars are tinted by status, carry a
label and assignee, and show progress.

Specify:
- **Task bar:** a rounded-cap bar (height comfortable for a 4px rhythm, `--r-full` ends), filled
  with its status colour from the `--st-*` families, an inline **label** (task title, truncating
  with ellipsis when the bar is short — and a label that floats just outside the bar when it's too
  narrow to hold text, like the image), a trailing `.avatar.xs` assignee, and a **% complete** fill
  (a denser segment of the same hue from the left, driven by checklist completion). Define the
  resting fill vs. the progress fill clearly in both themes.
- **States** (show each): **to-do** (`--st-block`/neutral, no progress), **in-progress**
  (`--st-prog`, partial fill), **review** (`--st-wait`), **done** (`--st-done`, full fill + a small
  `check`), **blocked/locked** (`task.locked` — muted `--st-block` with a `lock` glyph and a subtle
  hatch so it reads as "can't start yet"), **overdue** (past `due_date`, not done — a `--st-rej`
  edge/outline treatment without recolouring the whole bar), **selected/focus** (a `--ring` focus
  ring + slight lift), and **hover** (see tooltip below).
- **Summary / group bar:** the department swimlane's bracket bar (the thin bar with downturned end
  caps from the reference) spanning its tasks' min→max dates, in a **department-tinted** neutral (use
  the `.dept` chip colour), with the **workstream lead** name floating above it. Make it visually
  subordinate to the task bars (it summarises, it isn't a task).
- **Milestone marker:** a small diamond for `project_department.is_milestone` (and for a task with a
  due date but no start) sitting on the gridline at its date, with a short label beside it.
- **Hover tooltip** (`.dd`-style floating card, `--sh-pop`): task title, `start → due` dates,
  assignee, status `.badge`, and "% complete". 
- **Edit affordances** as annotations only (don't build interactions): subtle drag handles at each
  end (resize = change dates) and a move cursor on the body — show the handles on hover/selected.

Show a small gallery: one of each state, plus one summary bar with two child bars beneath it and one
milestone. **Light + dark**, Orbit tokens only, CSS scoped under the `.scr-timeline` root class.

---

## 3 — Dependency connector lines

Design **"Silk — Timeline connectors"** in the Orbit/Silk design system. Specify the elbow
(right-angle) connector lines that link dependent bars on the `.scr-timeline` canvas — the lines that
turn a set of bars into a *flow*. In Silk these edges come from **`workstream_edge`** (one swimlane
hands to the next) and **`handoff`** rows that link a `source_task_id` to a `target_task_id` across
departments, so connectors most often run **between** swimlanes.

Specify:
- **Default connector:** a thin orthogonal line (horizontal → vertical → horizontal) from the end of
  the upstream bar to the start of the downstream bar, in a quiet `--fg-soft`/`--border-strong`
  neutral with a small arrowhead at the target. Define the corner radius so elbows feel intentional,
  and the routing rule for the common case (end-to-start) shown in the reference.
- **Blocked-by-gate connector:** when the downstream task is `locked` because an upstream
  **handoff/approval gate** is unresolved, emphasise that edge — a `--st-wait` (amber, pending) or
  `--st-rej` (rejected) coloured line with a small gate glyph (lucide `shield-check` / `flag`) at
  the midpoint — so "this is what's blocking it" is obvious. Show pending vs. rejected.
- **Hover/affordance:** hovering either connected bar highlights the link and both endpoints (raise
  the line, thicken slightly, brighten the arrowhead); non-related bars stay calm. Show the
  highlighted state.
- **Cross-swimlane routing:** show a connector that travels vertically across one or two swimlanes
  (upstream bar in "Packaging", downstream in "Marketing"), since cross-department hand-offs are the
  10% this whole product exists to make legible — make that path readable, not a tangle.

Show a small scene: three bars in two swimlanes with a normal connector and one amber
blocked-by-gate connector, plus the same scene with one connector hover-highlighted. **Light +
dark**, Orbit tokens only, CSS scoped under the `.scr-timeline` root class.

---

## 4 — Time-axis header & zoom / filter toolbar

Design **"Silk — Timeline controls"** in the Orbit/Silk design system. Specify the sticky **time-axis
header** and the **toolbar** above the `.scr-timeline` chart — the controls that set the scale and
scope of what's shown.

Specify:
- **Axis header:** a two-row time scale — a **month band** (e.g. January · February · March · April)
  over a **week-tick row** (`W1 W2 W3 W4`), exactly like the reference. Define month-boundary
  dividers (`--border`) vs. week ticks (`--border-subtle`), the type sizes (months in
  `--t-sm`/`--w-semibold`, weeks in `--t-micro`/`--fg-muted`), and how the **current week** column is
  marked (a faint `--accent-tint` wash under it, aligned with the "today" line from PROMPT 1).
- **Zoom control:** a `.seg` segmented control (`role="tablist"`) with **Week · Month · Quarter**,
  showing how the axis density changes for each (Quarter = month columns; Month = week columns like
  the image; Week = day columns). Show the segmented control's active/inactive states.
- **Toolbar:** a left cluster with the project title/range label ("Jan – Apr 2026") and a **Today**
  `.btn.btn-secondary.sm` (jumps the canvas to now); a right cluster with a **department filter**
  (`.dd` multi-select of the project's departments using `.dept` chips, with a "+N" overflow like the
  People table) and a small **fit / collapse-all** `.btn.btn-ghost.icon`. Keep it one calm line at
  the 4px rhythm.

Show the axis header at **Month** zoom with the toolbar above it, plus a small inset showing the same
axis at **Quarter** zoom so the scale change reads. **Light + dark**, Orbit tokens only, CSS scoped
under the `.scr-timeline` root class.

---

## 5 — Empty & loading states

Design **"Silk — Timeline empty & loading"** in the Orbit/Silk design system. Specify what the
`.scr-timeline` view shows before there's anything to plot, reusing the existing `.empty` pattern.

Specify:
- **Empty — no dated work yet:** a centered `.empty` (muted lucide `calendar-range` or
  `gantt-chart`, a short title like "Nothing scheduled yet", a one-line nudge — e.g. "Add start and
  due dates to tasks to see them on the timeline"), shown inside the chart frame with the axis still
  visible above it so the screen reads as *the timeline, empty* rather than a blank page. Provide a
  primary action hint (`.btn.btn-primary.sm` — "Open the board"), since dates are set on tasks.
- **Empty — filtered to nothing:** the variant when a department filter excludes everything ("No
  workstreams match this filter") with a "Clear filter" `.btn.btn-ghost.sm`.
- **Loading skeleton:** the frame populated with shimmer placeholders — 3–4 skeleton swimlane groups,
  each with skeleton rows in the left panel and dim placeholder bars on the canvas, plus a skeleton
  axis. Use the surface/border tokens only (no new shimmer colour); keep it calm.

Show the no-dated-work empty state and the loading skeleton side by side. **Light + dark**, Orbit
tokens only (`.empty`), CSS scoped under the `.scr-timeline` root class.

---

## 6 — "Timeline" navigation entry

Design **"Silk — Timeline nav entry"** in the Orbit/Silk design system. Specify the entry point that
opens the timeline, consistent with how a project's existing sections (**Board / Files / Activity**)
are reached. Show it in **both** plausible homes so we can choose where it belongs:

Specify:
- **Project section nav (primary):** a **Timeline** item in the project's section navigation —
  lucide `gantt-chart-square` (or `calendar-range`) + label — matching the weight, spacing, and
  active treatment of the sibling Board / Files / Activity items. Show resting, hover, and **active**
  (on the timeline route, using `--accent` / `--accent-tint` exactly as the other active section
  items do).
- **App shell sidebar (secondary option):** show how the same item would read as a sub-item under the
  current project in the global `.sidebar`, in case we surface it there instead — same icon, the
  `.sidebar` active state, indented under the project.
- Keep both forms strictly within existing nav styling — no new nav pattern, just a new item.

Show the project section nav with **Timeline** active, plus the sidebar variant beside it. **Light +
dark**, Orbit tokens only, CSS scoped under the relevant nav scope (project section nav / `.sidebar`).

---

## Implementation notes (post-design)

*Not design instructions — engineering follow-up once the designs come back.*

- **Route:** new sub-view at `app/(app)/projects/[key]/timeline/page.tsx`, rendering `.scr-timeline`
  with `src/styles/screens/timeline.css` (per-screen scoped CSS, same pattern as `board.css` /
  `files.css`). Add the nav item wherever the existing project section nav (Board/Files/Activity) is
  rendered.
- **Data prerequisite (blocking for real bars):** add a nullable `task.start_date date` in a new
  additive migration (next sequential number after `42_…`), with the ClickHouse equivalent commented
  per the migration convention. Until then bars can fall back to `created_at → due_date`, but the
  proper span needs `start_date`. Same-dept task-to-task `dependency` is still deferred (per
  `5_projects_workstreams.sql`); connectors derive from `workstream_edge` + `handoff` for v1.
- **Query:** group `task` rows by `project_department_id`; swimlane order by
  `project_department.stage_index`; lead from `project_department.lead_id`; assignees from
  `task.assignee_id` + `task_assignee`; progress from `checklist_item` done ratio; `locked` →
  blocked; milestones from `project_department.is_milestone`/`milestone_date` and `project.target_date`.
- **Visibility:** reads already follow `can_read_workstream` / project participation (RLS) — no new
  policy needed; the timeline only shows workstreams the viewer can already see.
