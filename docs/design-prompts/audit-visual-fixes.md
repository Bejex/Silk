# Claude Design prompts — audit visual fixes

> Paste each prompt below into Claude Design **separately** to generate that surface. After each one
> is generated, hand me the fetch instruction and I'll implement the CSS/markup and wire any data
> source noted in the prompt. These six cover the **visual-only** items from the 2026-06-01 UI/UX
> audit that we deliberately did **not** self-author (per the "we don't create designs ourselves"
> rule in `CLAUDE.md`). Every backend/logic/correctness bug from that audit is already fixed and
> verified; these are the remaining design decisions.
>
> **Why these are needed:** the audit surfaced small visual gaps (a missing connection-status
> indicator, a low-contrast label, two inconsistent empty/spacing treatments, a wrapping chip, and a
> raw native date field). Each is a color/spacing/layout decision, so it needs a design pass rather
> than an invented value.
>
> **Global rules for every prompt below** (repeated inside each so they're independently
> copy-pasteable): use the **Orbit/Silk design system** exactly — cool-slate neutrals, one
> deep-indigo accent (`--accent` `#4338ca`), Inter, 8px radii (`--r`; `--r-lg` 12px; chips 6px;
> pills full), lucide icons, flat surfaces with a single hairline `--border` (shadows only on
> floating things via `--sh-pop`/`--sh-overlay`), a 4px spacing step, and the fixed status vocabulary
> (done=green, in-progress=blue, waiting=amber, blocked=gray, rejected=red). Reuse only existing
> tokens/components: `.btn` (`.btn-primary`/`.btn-secondary`/`.btn-ghost`, `.sm`/`.icon`), `.avatar`
> (`.xs`/`.sm`/`.lg`), `.badge` + status variants, `.dept` chips, `.dd` dropdown/menu, `.empty`
> empty-state, the shell (`.sidebar` + `.topbar`), `.input`. Introduce **no** new colors or patterns.
> Deliver **light + dark**, and scope all per-screen CSS under a `.scr-*` root class. The product is
> now **Silk** (no "Orbit" wordmark in any generated copy).

---

## 1 — Realtime connection-status indicator

Design **"Silk — Connection status"** in the Orbit/Silk design system. A compact, persistent
connection indicator for the app shell that reflects the live Realtime socket state (the app already
exposes `useRealtimeStatus()` → `{ status, connected }`; statuses map to **Connected** /
**Reconnecting** / **Offline**). It must feel calm — invisible-ish when healthy, clearly noticeable
when not.

Specify:
- **Placement:** in the `.sidebar` footer (near the existing "Theme · Light" row) — give a small,
  unobtrusive resting state. Also show how it would read if placed in the `.topbar` right cluster, so
  we can choose.
- **Three states**, using the status color vocabulary only:
  - **Connected** — minimal: a tiny green presence dot, label optional/hidden (or a very muted
    "Live"). No attention drawn.
  - **Reconnecting** — amber dot (subtle pulse) + "Reconnecting…".
  - **Offline** — red/gray dot + "Offline" + a quiet hint that live updates are paused.
- A pill form (dot + label on a tinted-by-status background, full radius) and a dot-only compact form
  (label appears on hover/tooltip). Show both.

Two examples side by side: the healthy resting state and the offline state. **Light + dark**, Orbit
tokens only, CSS scoped under a `.scr-*` root class.

---

## 2 — Board task-card reference ID

Design **"Silk — Task card ID treatment"** in the Orbit/Silk design system. On the Kanban board card
(`.tcard`), the task reference key (e.g. `WEB-150`) currently renders too low-contrast against the
white card surface — it's hard to scan. Re-specify just the `.key` label so it is comfortably
legible while staying clearly **secondary** to the task title.

Specify:
- The exact treatment for `.key`: a readable mid-slate text token (define which slate step), and/or a
  subtle mono/small-caps chip — pick the most legible option that still recedes beneath the title.
- Show the full `.tcard` in context (priority dot, key, status `.badge`, title, `.dept` chip,
  assignee `.avatar`, checklist hint) so the new ID weight reads correctly against the rest of the
  card, in all column states (todo/doing/review/done).
- Confirm contrast is adequate in **both** themes.

Show three cards (low/medium/high priority). **Light + dark**, Orbit tokens only, CSS scoped under a
`.scr-*` root class.

---

## 3 — Hand-off Inbox empty state (request list column)

Design **"Silk — Hand-off Inbox empty state"** in the Orbit/Silk design system. The Hand-off Inbox
(`.scr-handoffs`) is a two-column layout: a left **request list** and a right **detail pane**. Today
the right pane has a polished centered `.empty` (icon + "Select a request to review.") but the **left
list** shows only a terse top-left line ("Nothing here right now."), so the two empty regions look
like different designs. Bring the left-column empty state up to match.

Specify:
- A centered `.empty`-style treatment for the **left request list** when it has no items: a muted
  lucide icon (e.g. `inbox`), a short title, and a one-line nudge — visually consistent with the
  detail-pane empty state, sized for the narrower column.
- Show it for both inbox tabs ("Waiting on us" and "Waiting on others") with appropriate copy.
- Render the whole two-column inbox with both columns empty so the pair reads as one coherent design.

**Light + dark**, Orbit tokens only (`.empty`), CSS scoped under the `.scr-handoffs` root class.

---

## 4 — People table department "+N" overflow chip

Design **"Silk — People dept-chips overflow"** in the Orbit/Silk design system. On the People admin
table (`.scr-users` / the `.utable` rows), the DEPARTMENTS cell shows `.dept` chips; when a person
has several departments the "+3" overflow pill wraps onto a second line, creating ragged row heights
and a misaligned left edge versus single-department rows. Re-specify the cell so every row is a
single, equal-height line.

Specify:
- A single-line DEPARTMENTS cell: show as many `.dept` chips as fit, then a trailing **"+N"** chip
  inline on the same line (never wrapping). Define the truncation rule (how many chips show before
  collapsing to "+N") and the "+N" chip styling (a neutral `.dept`-sized chip).
- Optional: a tooltip/`.dd` listing the hidden departments on hover/click of "+N".
- Show rows with 1, 2, and 5 departments so row heights stay uniform.

**Light + dark**, Orbit tokens only (`.dept` chips), CSS scoped under the People screen's `.scr-*`
root class.

---

## 5 — Spacing & hierarchy polish (four existing screens)

Design **"Silk — Layout polish pass"** in the Orbit/Silk design system. Refine spacing/hierarchy on
four existing screens so they follow the airy 4px-step rhythm consistently — no new components, just
better proportions/hierarchy with existing tokens. Produce a refined version of each:

1. **My Work empty card** (`.scr-mywork`): today the "You're all caught up" `.empty` card stretches
   full-width above a large void. Constrain/center it (max-width, vertically balanced) so it feels
   intentional.
2. **Portfolio KPI stat row** (`.scr-portfolio .stat-row` / `.scard`): the tiles are tightly packed
   with weak label/number hierarchy. Specify tile sizing/spacing and a clearer label→value→delta
   hierarchy.
3. **Chat conversation-list row density** (`.scr-messages` rail rows): rows feel denser than the rest
   of the app. Specify padding that matches the 4px step used elsewhere.
4. **Settings General left gutter** (`.scr-settings`): a wide empty left gutter; specify the content
   column width/alignment to match the other settings sub-pages.

For each, show before-intent → refined. **Light + dark**, Orbit tokens only, CSS scoped under each
screen's `.scr-*` root class.

---

## 6 — Create-project "Target date" field

Design **"Silk — Date field"** in the Orbit/Silk design system. On the Create Project screen
(`.scr-create`), the "Target date" control is a raw native `<input type="date">` whose browser chrome
(locale `dd.mm.yyyy`, native calendar button) looks inconsistent with the sibling custom `.input`
fields. Specify a styled date field that matches the rest of the form. (Note: the meeting screen's
`.ms-pick.date` pattern is scoped to `.scr-ms` and not reachable here, so this needs its own
`.scr-create` treatment.)

Specify:
- A date field matching the form's `.input` styling: same height/border/radius/focus ring, with a
  leading lucide `calendar` icon and a readable formatted date display; the native picker still opens
  on click (a visually-hidden native `<input type="date">` overlay is fine).
- States: empty/placeholder, filled, focus, and disabled.
- Keep it consistent with the other fields on the screen (Project name, Project key, Description).

Show the field inside the Create Project form's "Basics" step. **Light + dark**, Orbit tokens only,
CSS scoped under the `.scr-create` root class.
