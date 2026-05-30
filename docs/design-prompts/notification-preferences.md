# Claude Design prompt — Notification preferences

> Paste into Claude Design to generate the UI. After it's generated, hand me the
> fetch instruction and I'll implement it + wire the backend (a
> `notification_preference` table keyed by profile + type + channel).
>
> **Why it's needed:** the Notifications design ships the feed but no way to
> control it. The bell/page imply a "what reaches me, and how" surface.

---

Design **"Orbit — Notification preferences"** in the Orbit design system. Match the
existing Orbit screens exactly: cool-slate neutrals, one deep-indigo accent
(`#4338ca`), Inter, 8px radii (`--r`, `--r-lg`), lucide icons, generous whitespace,
**light + dark**, and the `--sh-pop` / `--sh-overlay` elevations. Use only existing
Orbit tokens and components (`.btn`, `.seg`, `.switch`, `.avatar`, the `.n-type`
event-badge colors). No new colors or patterns.

A settings surface (it will live inside **Workspace settings** as a tab, and also be
reachable from the Notifications page header). Layout, top to bottom:

- **Header:** title "Notifications", sub "Choose what reaches you, and how."
- **Global row:** a "Pause all notifications" switch with a quiet "Snooze until…"
  affordance (Today / This week / Custom).
- **Per-type list** — one row for each of the 8 event types, reusing the
  Notifications design's icon + colored badge:
  Hand-off requested, Hand-off approved, Hand-off rejected, Changes requested,
  Task assigned, Task reassigned, Task blocked by a gate, Mention.
  Each row: the type's lucide icon in its colored `.n-type` chip, a bold label,
  a one-line description, and **per-channel controls on the right** — a compact
  segmented control or two small switches: **In-app** and **Email** (with an
  implicit "Off" = both off). Disabled/locked styling for any type that can't be
  turned off (e.g. a gate you own).
- **Footer note:** a quiet line explaining changes apply only to your account.

Show it as a single scrollable column inside the app shell (sidebar + topbar from
the other Orbit screens). Provide light + dark, and the usual per-screen CSS scoped
under a `.scr-*` root class.
