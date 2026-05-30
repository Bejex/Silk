# Design gap — Roles & access policy enforcement

**Design:** `Orbit Roles &amp; Access.html` (read-only permission reference + org-level policy toggles).
**Status:** UI implemented faithfully. The page is a **reference view**; the matrices are static documentation of the model RLS already enforces. The policy toggles persist but are **not yet read by RLS**.

## What the design assumed
A read-only explainer: org-role cards + matrix, dept-role cards + matrix, and four org-level policy switches (one is locked/core). `scripts/orbit-roles.js` only toggles a CSS class — no persistence, no enforcement.

## What we built
- Faithful page at `/roles` (cards, both permission matrices, legend, policy switches, note callout).
- Toggles persist to `organization.settings.policies` (jsonb, already exists) via `useUpdateOrgPolicies` (admin-only by existing `organization` RLS). The "Require gate approval before hand-off" switch stays locked (core invariant).

## Important: the matrices are descriptive, not the enforcement boundary
Actual permissions live in Postgres RLS (migrations 8 / 11). This page documents that model for admins — editing a matrix cell here would do nothing. Keep the matrix copy in sync with RLS if policies change.

## Done (migration 18)
- ✅ `members_may_reassign` is now **enforced**. `policy_enabled(key)` reads
  `organization.settings.policies`; the `task` UPDATE policy was widened so a dept **Member** (not just a
  boss) may update tasks in their own workstream when the flag is on, and a `task_member_reassign_guard`
  BEFORE UPDATE trigger restricts those member updates to the **assignee_id column only** (RLS can't gate
  columns). With the flag off, behavior is unchanged (boss/admin only).

## Still missing (future work)
The other two toggles have nothing to gate yet:
- `shareholders_view_financials` → needs the (future) budget/burn columns on the portfolio dashboard.
- `admins_act_as_user` → needs an impersonation path with an audit-log entry.
Until those exist, those two toggles remain a stored preference surfaced for transparency.
