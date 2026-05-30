# Design gap — Notifications backend

**Design:** `Orbit Notifications.html` (top-bar bell popover + `/notifications` full page).
**Status:** UI implemented and wired to a real `notification` table (migration `12_notifications.sql`). Event *routing* is the remaining gap.

## What the design assumed
A static array of 10 sample notifications (`scripts/orbit-notify.js` `DATA`), 8 event types, today/earlier grouping, unread badge, mark-(all-)read, and inline Accept/Decline on hand-off requests. No backend was specified.

## What we built
- `public.notification` table (recipient-scoped RLS, `read_at` for unread, `action` flag for the Accept/Decline rows, polymorphic `scope`/`scope_id` mirroring `activity`).
- Reads via `useNotifications()`; writes via `useMarkNotificationRead` / `useMarkAllNotificationsRead` (UPDATE `read_at`, allowed only on own rows).
- A dev seed mirroring the prototype feed for the demo admin (Dana Keller).

## Done (migrations 14–16)
1. **Event routing → notification rows.** ✅ `SECURITY DEFINER` triggers now insert notification rows
   (gated by `notif_wants_in_app`, which honors each recipient's preferences / pause / snooze):
   - hand-off requested → target-dept Owners/PMs (`type=handoff`, `action=true`) — `handoff_notify_created`,
   - hand-off approved / rejected / changes → the requester — `handoff_notify_resolved`,
   - task assigned / reassigned → the (new) assignee — re-created `task_activity()`,
   - task blocked by a gate (`locked` false→true) → the assignee — `task_activity()`.
   Clients still cannot INSERT (no INSERT policy).
3. **Accept/Decline action.** ✅ Inline buttons on a `scope='handoff'` notification call `resolve_handoff`
   (Accept→approve, Decline→reject) then mark read, via `useActOnNotification`.
4. **Read-only `read_at` guard.** ✅ `notification_guard` BEFORE UPDATE trigger raises unless only
   `read_at` changes.

## Still missing (future work)
2. **Realtime.** Subscribe the bell to `notification` inserts so the badge updates live (Phase 4).
5. **@mention routing — frontend token pending.** The `comment_notify_mentions` trigger is in place and
   parses a structured `@[[<profile_uuid>]]` token, but the Task slide-over's comment composer is plain
   text and does not emit that token yet. Add a mention input that inserts the token to light this up.
6. **Rich text safety.** `body` is plain text rendered with `textContent` (no `dangerouslySetInnerHTML`).
   If we later want bold actors / accent project names, store structured fields (actor, target, project)
   and compose in React — never store HTML.
