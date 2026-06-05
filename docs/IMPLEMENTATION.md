# Silk (Orbit) — implementation notes

The 12 designed Orbit screens, built as a real Next.js + Supabase app from the Claude Design
handoff bundle. `next build` is green; auth + RLS verified end-to-end.

## Run it

```bash
npm install          # already done
npm run dev          # http://localhost:3000
```

Sign in at `/login` as the seeded admin:

- **Email:** `dana@northwind.co`
- **Password:** `OrbitDemo2026!`  ← change this; it was created via a one-off admin call for the demo.

You land on the **Portfolio** dashboard with the seeded **Northwind** demo data (6 projects incl.
the "Implement Tool X" cross-functional flow). Sign out via the user row at the bottom of the sidebar.

## Stack (see project CLAUDE.md)

Next.js 14 (App Router, TS) · **verbatim Orbit CSS** (no Tailwind/shadcn) · lucide-react ·
self-hosted @fontsource/inter (no external CDNs) · TanStack Query · dnd-kit · @supabase/ssr.

## Layout

- `app/` — routes. `app/(app)/*` are inside the shell (sidebar + topbar via `app/(app)/layout.tsx`);
  `app/login`, `app/setup`, `app/design-system` are standalone.
- `src/components/` — `Icon`, `Sidebar` (3 route-driven personas), `ThemeProvider`, `Providers`, `FirstRunGate`, `BrandMark`.
- `src/hooks/` — `queries.ts` (reads) + `mutations.ts` (writes), all RLS-scoped.
- `src/lib/` — `supabase/` (browser + server + middleware), `database.types.ts` (generated), `format.ts`, `enums.ts`, `keys.ts`, `queryClient.ts`, `env.ts`.
- `src/styles/` — `tokens.css` + `components.css` + `shell.css` (global, verbatim) + `screens/*.css` (scoped per screen).
- `migrations/` — `1`–`11` schema/RLS + `10_seed_dev.sql` (dev seed). `docs/design-gaps/` — Claude Design briefs.

## Backend (Supabase `yladfesrbojwcrensolb`)

- 11 numbered migrations: org/profile (+ signup trigger) → departments → projects/workstreams/edges →
  tasks (+ activity triggers) → collab → **RLS** → views + RPCs → security hardening. Each file carries
  the mandated commented ClickHouse port + DOWN block.
- **RLS** is the enforcement boundary (org-scoped; role-gated writes; recursion-safe helpers). Verified:
  signed-in Dana sees the org's data; anon sees nothing.
- **RPCs:** `create_project`, `resolve_handoff` (approve/reject/changes + unlock), `invite_user`, `complete_setup`.
- **Seed is separate** from the schema chain — `migrations/10_seed_dev.sql`, idempotent, dev-only.
  Production fresh installs stay empty and go through first-run setup (PRD invariant).

## Known stubs / deviations (faithful where designed; flagged where not)

- **Design gaps → `docs/design-gaps/*.md`** (Claude Design prompts): My Work, forgot-password, ⌘K search,
  notifications, org switcher, admin Roles/Workspace, logo upload. These links are no-ops until designed.
- Portfolio: bottleneck shows warn/clear only (no `crit` severity in the data); some prototype stat
  sub-lines are now data-derived/generic; gate-queue avatars are neutral.
- Departments created via the UI/first-run may store color as a CSS-var string (e.g. `var(--blue-500)`)
  vs hex in the seed — both render; normalize to hex if it matters.
- First-run department **owner** selection is local-only (a not-yet-created profile can't be a member yet).
- Org **logo upload** is a visual stub (wire to Supabase Storage once designed).
- Flow engine is "lite": `resolve_handoff` unlocks a workstream when all its incoming approvals clear;
  full dependency-level automation is Phase 2.

## Follow-ups

- **Security:** stayed on **Next 14.2.35** (latest patch on the mandated major; resolves the critical CVE).
  `npm audit` still suggests Next 16 (breaking, off-spec) for residual SSR/postcss advisories — revisit the
  Next major as a deliberate stack decision. Enable Supabase Auth **leaked-password protection** (a project
  auth toggle) when convenient.
- Realtime (PRD Phase 4), optimistic UI on the hot interactions, pgtap RLS test suite, and the gap designs.
