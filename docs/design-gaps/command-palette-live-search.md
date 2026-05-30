# Design gap — Command palette live search

**Design:** `Orbit Command Palette.html` (`⌘K` global overlay).
**Status:** UI implemented faithfully (overlay, grouped results, keyboard nav, quick actions) **and now
backed by live, RLS-scoped search** (migration `17_command_palette_search.sql`). The prototype's static
dataset has been removed.

## What the design assumed
`scripts/orbit-command.js` ships a static `GROUPS` dataset (Projects / Tasks / Departments / People / Hand-offs) + a `Quick actions` group, with substring match-highlight and ↑/↓/↵/esc navigation. It was never wired to real data.

## What we built
- Global `⌘K` / `Ctrl+K` toggle (mounted once in `app/(app)/layout.tsx`) + click-to-open on any top-bar `.search`.
- Faithful overlay, grouped results, match highlight, keyboard nav, empty state, footer legend.
- **Quick actions are wired** to real routes/behaviors: New project → `/projects/new`, Go to Portfolio → `/`, Toggle theme → `useTheme()`, **New hand-off request → opens the composer** (`orbit:new-handoff`). (New task is still a no-op until that flow exists.)
- **Live results:** a debounced `useGlobalSearch()` calls the `search_everything(p_q)` RPC (SECURITY
  INVOKER, so rows are RLS-scoped to the caller) across `project` (key, name) · `task` (key, title) ·
  `department` (name) · `profile` (full_name, email) · `handoff` (title). Enter navigates to the matching
  route (`/projects/[key]`, `/tasks/[key]`, `/departments`, `/users`, `/handoffs`).

## Still missing (future work)
- Ranking is simple `ilike` + per-kind caps. Consider a Postgres `pg_trgm` / `tsvector` index and
  prefix-weighted ranking if the result quality or latency degrades at scale.
