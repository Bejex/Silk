# Claude Design prompts — Calendar (time management)

> Paste each prompt below into Claude Design **separately** to generate that surface. After each one
> is generated, hand me the fetch instruction and I'll implement the CSS/markup and wire the data
> source noted in the prompt. These eight prompts cover the **Calendar** feature — a personal
> time-management surface where a person sees their meetings, blocks time to work across multiple
> tasks, watches task due-dates, sets reminders, and can overlay a teammate's availability.
>
> **Why this is needed:** the calendar is net-new visual structure (a month grid, week/day time-grid,
> event pills, composer/detail popovers, a drag-to-schedule tray). Per the "we don't create designs
> ourselves" rule in `CLAUDE.md`, none of this layout/spacing/color may be invented in code — it needs
> a design pass first. The **non-visual** parts (a `calendar_event` table, scheduled-reminder routing,
> the `/calendar` route) are listed at the bottom and will be built separately from migrations/queries,
> not designed.
>
> **What already exists to reuse (do not redesign):**
> - **Meetings** already have a model and a working **Schedule meeting** composer (`.scr-ms`
>   `ms-modal ms-composer`). The calendar's *meeting* item links to that existing modal — prompt 4
>   hands off to it rather than re-drawing meeting creation.
> - **Notifications/bell** already exist (`NotificationsBell`, `NotificationRow`, an in-app/email
>   channel model). Reminders surface through that bell plus a pre-event toast (prompt 8).
> - **Tasks** carry a `due_date` (date only) and a `.key` (e.g. `WEB-150`), a priority dot, and a
>   status `.badge`. "Task time-blocks" (focus blocks) are a **new** calendar concept layered on top.
>
> **Global rules for every prompt below** (repeated inside each so they're independently
> copy-pasteable): use the **Orbit/Silk design system** exactly — cool-slate neutrals, one
> deep-indigo accent (`--accent` `#4338ca`), Inter, 8px radii (`--r`; `--r-lg` 12px; chips 6px;
> pills full), lucide icons, flat surfaces with a single hairline `--border` (shadows only on
> floating things via `--sh-pop`/`--sh-overlay`), a 4px spacing step, and the fixed status vocabulary
> (done=green, in-progress=blue, waiting=amber, blocked=gray, rejected=red). Reuse only existing
> tokens/components: `.btn` (`.btn-primary`/`.btn-secondary`/`.btn-ghost`, `.sm`/`.icon`), `.avatar`
> (`.xs`/`.sm`/`.lg`), `.badge` + status variants, `.dept` chips, `.dd` dropdown/menu, `.seg`
> segmented control, `.switch` toggle, `.chip`, `.empty` empty-state, `.input`, the shell
> (`.sidebar` + `.topbar`), and the meeting composer's `.ms-pick` date/time controls. Introduce
> **no** new colors or patterns. Deliver **light + dark**, and scope all per-screen CSS under the
> **`.scr-cal`** root class (children `.scr-cal-*`), unless a prompt reuses an existing screen's root.
> The product is **Silk** (no "Orbit" wordmark in any generated copy).
>
> **Item color vocabulary** (use the same mapping in every prompt — existing tokens only, no new hues):
> - **Meeting** → indigo accent (`--accent` / `--accent-tint` / `--accent-text`).
> - **Task focus-block** → in-progress blue (`--st-prog-*`: `bg`/`bd`/`fg`/`dot`).
> - **Task due-date** → waiting amber (`--st-wait-*`).
> - **Reminder** → neutral slate (`--st-block-*`) with an `alarm-clock` / `bell` lucide glyph to
>   distinguish it; do not invent a violet/new color.
>
> Relevant lucide icons (all available via `Icon`): `calendar`, `calendar-days`, `calendar-clock`,
> `calendar-plus`, `calendar-range`, `clock`, `alarm-clock`, `bell`, `chevron-left`, `chevron-right`,
> `chevron-down`, `plus`, `x`, `check`, `grip-vertical`, `users`, `video`.

---

## 1 — Calendar shell & chrome

Design **"Silk — Calendar shell"** in the Orbit/Silk design system. This is the **frame** for the
whole `/calendar` screen — the chrome around whichever view (Month / Week / Day) is mounted in the
main area. It should feel like a first-class app surface, as calm and dense as the rest of Silk.

Specify:
- **Top toolbar** (a `.scr-cal-bar`): on the left, a **Today** `.btn .btn-secondary .sm`, a
  prev/next chevron pair (`chevron-left`/`chevron-right` `.btn .icon .sm`), and the current
  **range title** (e.g. "June 2026", or "Jun 2–8" in week, "Thu Jun 5" in day) as an `--t-h2`
  heading. On the right, a **Month / Week / Day** `.seg` segmented control and a **New** `.btn
  .btn-primary` (leading `plus`) that opens the quick-create popover (prompt 4).
- **Left utility rail** (`.scr-cal-rail`, ~232px), stacked:
  - a **mini-month** date picker (compact 7×6 grid, today dot, selected day in `--accent-tint`,
    its own prev/next chevrons) that drives the main view's focus date;
  - a **"Show"** legend/filter: one toggle row per item type (Meetings, Focus blocks, Due dates,
    Reminders), each a `.switch` (or check) with the type's color swatch + label — toggling hides
    that type across all views;
  - a **"People"** section for the team overlay: the current user pinned at top, then an **"Add
    person…"** `.dd` people-picker to overlay a teammate/department's availability (this only feeds
    prompt 7; show the picker collapsed here). Each added person gets a removable `.chip` with a
    color swatch.
- Empty main area is fine here — just show the frame with one view's outline ghosted in. Keep the
  rail visually subordinate to the calendar (sunken/`--surface-muted`, hairline divider).

Show the shell at desktop width with the **Week** segment active. **Light + dark**, Orbit tokens
only, CSS scoped under the `.scr-cal` root class.

---

## 2 — Month view

Design **"Silk — Calendar month view"** in the Orbit/Silk design system. The month grid that mounts
in the Calendar shell's main area (prompt 1). Optimized for at-a-glance overview, not hour-level
planning.

Specify:
- A **6-row × 7-column** month grid (`.scr-cal-month`) with a sticky weekday header row
  (Mon–Sun). Each **day cell** shows its date number top-left; **today** is clearly marked (accent
  ring or filled date chip); **out-of-month** days are muted (`--fg-soft`, `--surface-muted`);
  weekends get a subtle sunken tint. Cells are equal height and the grid fills the area.
- **Event pills** inside a cell, color-coded by the item vocabulary (meeting=indigo,
  focus-block=blue, due-date=amber, reminder=slate). A timed pill shows a small leading time +
  title on one truncated line; an all-day **due-date** reads as a flatter marker. Define the
  per-cell cap (e.g. show 3) then a **"+N more"** link that opens a day-popover or switches to Day
  view.
- **Hover** affordance on an empty part of a cell (a faint "+") and click-to-create (opens prompt 4
  anchored to that day). Clicking a pill opens the detail popover (prompt 5).
- Show a realistic month: a today cell with 2 meetings + 1 focus block, another day hitting the cap
  with "+2 more", a due-date marker, and a reminder.

**Light + dark**, Orbit tokens only, CSS scoped under the `.scr-cal` root class.

---

## 3 — Week & Day time-grid

Design **"Silk — Calendar week/day grid"** in the Orbit/Silk design system. The hour-by-hour
time-grid used for actual time management — placing focus blocks and meetings across the day. One
design covers both **Week** (7 day-columns) and **Day** (1 wide column); show both.

Specify:
- A scrollable **time-grid** (`.scr-cal-grid`): a left **hour gutter** (configurable band, default
  ~7am–9pm, with a way to scroll earlier/later), faint hour rules, a **day-column header** row
  (weekday + date; today's header emphasized). A **current-time line** (thin accent line + dot) at
  the live time on today's column.
- A top **all-day lane** above the grid for **due-date** markers (amber), full-width per day,
  separate from the timed area.
- **Event blocks** positioned by start time and sized by duration, color-coded by type
  (meeting=indigo, focus-block=blue). A block shows title, time range, and (for meetings) a tiny
  invitee avatar-stack or `video` glyph; (for focus blocks) the task `.key`. Define **overlap**
  handling: concurrent blocks split the column side-by-side.
- **Drag affordances** (visual only — behavior wired later): a drag handle / resize edge on a block
  (move + change duration), and a drag-select on empty grid to create (ghost block + "New focus
  block" hint, opening prompt 4). Show the drop-target highlight state.
- Show the **Week** with a normal workday (a standup meeting, two focus blocks, an overlap, a
  due-date in the all-day lane) and the **Day** view of that same today.

**Light + dark**, Orbit tokens only, CSS scoped under the `.scr-cal` root class.

---

## 4 — Quick-create composer popover

Design **"Silk — Calendar quick-create"** in the Orbit/Silk design system. A compact popover that
opens from the **New** button or by clicking/drag-selecting a slot, to create one of three things
quickly. (For a full meeting it hands off to the existing **Schedule meeting** modal — do **not**
redraw that; just show the entry point.)

Specify:
- A small anchored popover (`.scr-cal-create`, ~360px, `--sh-overlay`, the slide/scale-in motion
  used by `.scr-newpop`) with a **type `.seg`** at top: **Focus block** / **Reminder** / **Meeting**.
- **Focus block** (default): a **task picker** (`.dd`, searchable, each option = priority dot +
  `.key` + title; plus a "No task — just a block" option), a **When** row reusing the meeting
  composer's `.ms-pick` date + start/end time controls, and an optional **reminder offset** chip
  row (prompt 8). Primary `.btn-primary` "Add block".
- **Reminder**: a title `.input`, a **When** (`.ms-pick` date + single time), and the **offset**
  chooser (prompt 8). Primary "Add reminder".
- **Meeting**: a short note that this opens the full **Schedule meeting** composer, with a
  `.btn-primary` (leading `calendar-plus`) "Open scheduler" — the popover defers to the existing
  `.scr-ms` modal, preselecting the clicked date/time.
- States: the three segments, an empty/placeholder focus-block, and a filled focus-block ready to
  save. Anchor it to a grid slot so the relationship to prompt 3 reads.

**Light + dark**, Orbit tokens only, CSS scoped under the `.scr-cal` root class.

---

## 5 — Event detail popover

Design **"Silk — Calendar event detail"** in the Orbit/Silk design system. The popover shown when an
existing item on the calendar is clicked. One design, **four type variants**, sharing a layout but
type-colored.

Specify:
- A popover (`.scr-cal-detail`, `--sh-overlay`) with a **type-colored header** (a left color
  bar/tint + type glyph + title), a close `x`, and a meta line (date · time range). Reuse `.badge`,
  `.avatar`, `.dept`, `.key` where relevant.
- **Meeting**: agenda snippet, an invitee **avatar-stack** with accept/decline state, linked
  project `.dept` chip if any, and actions — **Join** `.btn-primary` (leading `video`, shown when
  live/soon), **Edit**, **Reschedule**, **Cancel** (`.btn-ghost`, danger on Cancel).
- **Focus block**: the linked task (`.key` + title, priority dot, status `.badge`), actions —
  **Mark task done**, **Reschedule**, **Delete block**. If "just a block", show the free-text note
  instead of a task.
- **Due-date**: read-only-ish — the task summary + an **Open task** `.btn-secondary`; make clear
  this marker follows the task's real due date.
- **Reminder**: the reminder text + its offset, actions **Edit** and **Dismiss**.
- Show all four variants side by side so the shared structure + per-type color reads.

**Light + dark**, Orbit tokens only, CSS scoped under the `.scr-cal` root class.

---

## 6 — Unscheduled-tasks tray + drag-to-schedule

Design **"Silk — Schedule-tasks tray"** in the Orbit/Silk design system. A rail of *my* tasks that
need time, draggable onto the week/day grid (prompt 3) to create a focus block — the core
"plan my day across multiple tasks" interaction.

Specify:
- A **tray** (`.scr-cal-tray`) that docks on the right of the time-grid (or as a slide-in panel):
  a header ("To schedule" + count), an optional small filter (`.seg`: Due soon / Assigned to me /
  All), and a scrollable list of **draggable task cards**. Each card is compact: a `grip-vertical`
  drag handle, priority dot, `.key`, truncated title, and a small **due chip** (amber when due
  soon, red when overdue) + estimated-duration hint if present.
- The **drag** states: resting card, lifted/dragging card (with `--sh-pop`), and how it reads as a
  **ghost focus-block** over the grid drop target (blue, snapped to the nearest slot). Show the
  drop-target highlight on the grid.
- An `.empty` state ("Nothing waiting to be scheduled — you're planned out.") with a muted
  `calendar-check`/`check` lucide icon, matching Silk's other empty states.
- Show the tray beside a Day grid mid-drag (one card lifted, ghost block landing at ~2pm).

**Light + dark**, Orbit tokens only (`.empty`, `.chip`, priority dots), CSS scoped under the
`.scr-cal` root class.

---

## 7 — Team availability overlay

Design **"Silk — Calendar availability overlay"** in the Orbit/Silk design system. The read-only
overlay that shows when a teammate (or department) is **busy**, layered onto the week/day grid so
you can find a free slot. Privacy-respecting: it reveals busy/free only, never event contents.

Specify:
- How an added person (from the shell's People rail, prompt 1) renders as a **busy overlay** on the
  time-grid: muted/hatched blocks in that person's swatch color, clearly **behind** and lighter than
  the user's own blocks (lower contrast, no titles). When two+ people are overlaid, define how
  stacked busy bands read without becoming noise.
- A small **legend / people chips** state echoing the rail: each overlaid person as a removable
  `.chip` with swatch; a "Find a time" hint that highlights columns/slots where everyone is free
  (a faint accent wash on open slots).
- The **picker** moment: the `.dd` people/department search used to add someone (reuse the
  `ms-pick-list`/`dd-opt` row pattern — avatar + name + role).
- Show a Week grid with the user's real blocks plus **two** teammates' busy overlays and one clearly
  free shared slot highlighted.

**Light + dark**, Orbit tokens only, CSS scoped under the `.scr-cal` root class.

---

## 8 — Reminders: offset chooser, bell row & pre-event toast

Design **"Silk — Reminders"** in the Orbit/Silk design system. The reminder pieces that span the
calendar and the existing notification system. Three connected surfaces.

Specify:
- **Offset chooser** (`.scr-cal-remind`): a compact control to pick when a reminder fires relative
  to its item — preset chips ("At time", "10 min before", "1 hr before", "1 day before") plus a
  "Custom…" entry, built from `.chip`/`.seg`. Show selected vs unselected. This is what prompts 4
  and 5 embed.
- **Bell row variant**: how a *fired* reminder reads in the existing notifications bell — a
  `NotificationRow`-style row with an `alarm-clock` glyph, the reminder/event title, its time, and
  (for a meeting reminder) an inline **Join** action. Keep it visually consistent with the existing
  notification rows (do not redesign the bell — just the new reminder row variant), read vs unread.
- **Pre-event toast/banner**: a transient corner toast that appears shortly before an event —
  `--sh-overlay`, item-type colored accent, title + countdown ("Standup in 10 min"), a **Join** /
  **Dismiss** / **Snooze 5 min** action row. Show meeting and focus-block variants.
- Optional: a compact **Reminders list** popover (upcoming reminders, each with edit/dismiss) if it
  helps the set read as one system.

**Light + dark**, Orbit tokens only (`.chip`, `.seg`, notification-row + toast patterns), CSS scoped
under the `.scr-cal` root class (and the existing notification root for the bell-row variant).

---

## Backend this will need (build separately — no design required)

Listed here so nothing is dropped once the designs land. These are **non-visual** and will be built
from migrations/queries per Silk's conventions, not invented as UI:

- **`calendar_event` table** (new migration, next sequential number in `migrations/`): holds task
  **focus-blocks** and standalone **reminders** — `org_id`, `owner_id`, `kind`
  (`focus_block`/`reminder`), `title`, `start`/`end` (timestamptz), optional `task_id`,
  `reminder_offset` (interval/minutes, nullable), timestamps. **Owner-scoped RLS** (you see/manage
  your own; team overlay exposes busy/free only). Include the commented ClickHouse port per the
  migration rule.
- **Scheduled reminders**: add a `reminder` value to the notification `type` enum and extend
  notification routing to emit **future-dated** reminder notifications that feed the existing
  `NotificationsBell`. Reuse the `in_app | email` channel/preference model already present.
- **`/calendar` route**: new `app/(app)/calendar/` page + a **sidebar entry** in
  `src/components/Sidebar.tsx` (Workspace group, near **My Work**), gated like other workspace nav.
- **Meetings**: reuse the existing `meeting` / `meeting_participant` model and `ScheduleMeetingModal`
  — the calendar reads scheduled meetings and links out to that composer; it does not duplicate them.
- **Team availability**: a read-only query over other users' meetings + `calendar_event` rows
  returning **busy intervals only** (start/end, no titles), RLS-safe, for the overlay in prompt 7.
