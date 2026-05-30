# Design gap — Notification preferences backend

**Design:** `Orbit Notification Preferences.html` (Workspace settings → Notifications tab, also
reachable from the Notifications page header).
**Status:** UI implemented (`app/(app)/settings/notifications/page.tsx`, `.scr-np`) and wired to real
`notification_preference` + `notification_setting` tables (migration `14_notification_preferences.sql`).

## What the design assumed
A per-account surface with: a global **Pause all** switch + **Snooze until…** (Today / This week /
Custom); an 8-row × 2-channel (**In-app** / **Email**) switch matrix over the event types
(`handoff/approved/rejected/changes/assigned/reassigned/blocked/mention`); one **required** cell
(blocked · in-app) that can't be silenced; and "changes save automatically". No backend was specified.

## What we built
- `notification_preference (org_id, profile_id, type, channel, enabled)` — unique per
  `(profile_id, type, channel)`. **Absence of a row = channel ON** (sensible default); only deviations
  are stored. `notification_channel` enum = `in_app | email`.
- `notification_setting (profile_id pk, paused, snooze_until)` — the global pause/snooze.
- RLS is **self-managed**: a profile reads/writes only its own rows (`profile_id = current_profile_id()`).
- `notif_wants_in_app(recipient, type)` gates the routing layer (migration 16): default ON; an explicit
  `(type, in_app)=false` row suppresses; `blocked` is always on (required); `handoff` requests bypass
  pause/snooze (urgent); everything else is suppressed while paused or actively snoozed.
- Frontend: `useNotificationPrefs()` read, `useSetNotificationPref` / `useSetNotificationPause`
  mutations; toggles auto-save; the matrix dims and locks while paused.

## Missing parts from our design system (documented, not invented)
1. **Email channel has no delivery backend.** This is an on-prem Phase 0 build with no SMTP, so the
   `email` column is **stored but never consumed** — `notif_wants_in_app` only gates the in-app feed.
   When email delivery is added, read the `email` preference the same way before sending.
2. **Snooze "Custom" needs a date-picker.** *Today* and *This week* persist concrete `snooze_until`
   timestamps; **Custom** currently falls back to an indefinite pause because the design ships no
   date-picker component. Add a picker (or reuse a future Orbit date control) to set an arbitrary time.
3. **`.switch` is not a global component in this repo.** The design system ships `.switch` globally
   (`orbit-roles.css`), but the port scoped it under `.scr-roles` (`src/styles/screens/roles.css`). It
   is re-scoped under `.scr-np` in `notifyprefs.css` to avoid touching the Roles page. **Recommend
   promoting `.switch` / `.knob` to `components.css`** as a shared component and removing the two
   scoped copies.
4. **Workspace Settings shell is not built.** The design shows a settings tab strip
   (General / Appearance / **Notifications** / Instance); only **Notifications** is live. The other tabs
   render as inert visual tabs (matching the design's own static JS) pending a real Workspace Settings
   container.
