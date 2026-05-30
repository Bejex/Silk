# Silk — Project Guide for Claude Code

> This is the **project-level** guide. The global `~/CLAUDE.md` still applies in full
> (honesty, destructive-action hard rules, security, deployment awareness) — this file
> adds project-specific context and does not repeat those rules.

## What Silk is

Silk (formerly codename "Orbit") is an **on-premise, organization-aware project execution
tool**. Day to day it's a dead-simple board where a department boss creates tasks and delegates
them through people. When work spans departments, projects flow through **typed hand-offs and
approval gates**, with a shareholder governance layer watching the whole portfolio live. The
goal is to beat Jira on speed, simplicity, and cross-functional coordination.

Two north stars — and the test for every feature:

1. **Speed & simplicity** — every action fast, no training needed. *If it feels like Jira, cut it.*
2. **Cross-functional clarity** — surface "who's blocking what" across departments automatically.

Design split: ruthlessly simple for the everyday **90%** (a boss delegates a task through their
team) and uniquely smart for the cross-functional **10%** (departments, hand-offs, gates). The
flow engine must never leak complexity into the simple daily path.

**Full spec → [`docs/PRD.md`](docs/PRD.md).** Read it before building a feature.

## Stack & architecture

- **Frontend:** Next.js 14 (App Router, TypeScript), dnd-kit (board drag-drop), TanStack Query.
  - **Styling decision (v1):** the finished Claude Design prototype ships a bespoke "Orbit"
    token/component CSS system, so we **port that CSS verbatim** (global `src/styles/tokens.css`
    + `components.css` + `shell.css`, per-screen CSS scoped under a `.scr-*` root class) and use
    **lucide-react** + self-hosted **@fontsource/inter** (no external CDNs — on-prem). We did **not**
    adopt Tailwind/shadcn for the ported UI; revisit if/when net-new UI is built outside the design.
- **Flow engine:** evaluates dependencies/gates, locks/unlocks tasks, routes hand-offs.
- **Backend:** self-hosted Supabase — Postgres (+RLS) · GoTrue · PostgREST · Realtime · Storage · Kong.
- **Deploy:** single Docker Compose file, LAN-only, no runtime internet egress. Realtime drives
  live boards/dashboards/inbox badges. Nightly `pg_dump` backups.
- **Supabase project ref:** `yladfesrbojwcrensolb` (see `README.md`). A project-scoped Supabase
  MCP server is wired to this folder.

## Domain model (the rules that matter)

Core entities: `organization` → `department` → `department_member`, and
`project` → `project_department` (a **workstream**) → `column` → `task` → `checklist_item`,
plus `dependency`, `handoff` (+ `handoff_message`), `comment`, `activity`, `label`. Full schema
in PRD §7.

Non-obvious invariants — get these wrong and the product breaks:

- **Zero seeded departments.** Migrations create schema but insert **no** departments. The first
  Admin creates them in the first-run wizard. Never seed example departments.
- **`organization.setup_complete`** gates the first-run wizard. Don't bypass it.
- **Assignment history = the `activity` table** (`type` in `assigned`/`reassigned`). There is no
  separate history table; write activity rows on every (re)assignment.
- **`task.locked`** is driven by the flow engine (upstream gate unresolved), not set by hand.
- **No sub-tasks** beyond one level — use `checklist_item` for multi-step work.

## Roles & permissions

Org roles: **Shareholder** (governance/portfolio, creates projects), **Admin** (full system
admin), **Member** (power comes from dept role). Dept roles (per department): **Owner**, **PM**,
**Member**. "**Boss**" = Owner or PM.

**RLS is the enforcement boundary** — permissions live in Postgres policies, not just the UI.
Read = you're in the assigned department (or Shareholder/Admin); edit/assign = Owner/PM of that
workstream's dept (or Admin); approve/reject a gate = Owner/PM of the **target** dept; create
project/assign depts = Shareholder/Admin; create departments = Admin. Full matrix: PRD §10.

## Build phases (current: Phase 0 — Foundation)

| Phase | Scope |
|-------|-------|
| **0 — Foundation** *(current)* | Docker + Supabase, schema + RLS, auth, profiles, first-run setup, Admin-created departments |
| 1 — Execution core | Projects, workstreams, per-dept Kanban, tasks, drag-drop, quick-add, assignments, task slide-over, basic My Work |
| 2 — Flow engine ⭐ | Dependencies, hand-offs, approval gates, task locking, Hand-off Inbox |
| 3 — Governance & views ⭐ | Portfolio Dashboard, Project Flow View, Department Manager Dashboard, enriched My Work, health + bottleneck detection |
| 4 — Polish | Realtime everywhere, search, full activity, keyboard shortcuts, notifications |
| 5 — Later | SSO/SAML, attachments, reporting/exports, flow templates, automations |

The repo is currently greenfield (only `README.md`, `.env.example`, `.gitignore`).

## How to work in this repo (engineering principles)

Adapted from the Karpathy AI-coding guidelines — these reduce the usual LLM failure modes:

- **Think before coding.** State assumptions explicitly instead of silently guessing. Surface
  ambiguity and ask before implementing. When uncertain, offer the trade-offs rather than a
  confident wrong answer. (See PRD §13 for still-open decisions — confirm, don't assume.)
- **Simplicity first.** Write only the code the stated task needs. No speculative features,
  premature abstractions, or defensive error handling for cases that can't happen. If a solution
  could be much shorter, rewrite it. This mirrors the product's own "if it feels like Jira, cut it."
- **Surgical changes.** Change only what the request requires. Don't refactor or reformat adjacent
  code, and remove only the dead code your change created. Match the surrounding style.
- **Goal-driven execution.** Turn each task into a verifiable success criterion (a test, a query,
  a screen that behaves a certain way), then loop until it's actually met — don't stop at
  "looks right."

## Design workflow (never self-author designs)

**We do not create designs ourselves.** Claude must not invent UI, layouts, components, colors,
spacing, or visual structure. If a design for something hasn't been provided, **do not build it.**

After every prompt, if a task needs a design that's missing, **stop and hand back a Claude Design
prompt** — a short, copy-pasteable brief describing the screen/component to generate in Claude
Design — instead of implementing anything visual. Then wait.

**Only** once I paste a Claude Design fetch instruction — like:

```
Fetch this design file, read its readme, and implement the relevant aspects of the design.
https://api.anthropic.com/v1/design/h/Hl-fZTqyQTNsPqiocWpYNg?open_file=Orbit+Design+System.html
Implement: Orbit Design System.html
```

— do we fetch that design file, read its README, and implement the relevant aspects. No design
URL = no UI work; build only the non-visual parts (schema, RLS, flow engine, queries) and
provide the Claude Design prompt for the rest.

## Project conventions & guardrails

- **Secrets:** only in `.env` (gitignored). Copy `.env.example` → `.env` to recreate; never commit
  real keys, never hardcode them.
- **RLS-first:** model every access rule as a Postgres policy. Do **not** reach for the
  service-role / secret key to bypass RLS in app code — that key bypasses all security.
- **Migrations:** schema changes go through migrations with `up`/`down`; prefer non-destructive,
  additive changes. Treat the database as production-live.
- **SQL migration files:** every SQL script we run lives in a `migrations/` folder, named with a
  sequential integer prefix starting at `1` and increasing by one each time —
  `1_migration_name.sql`, `2_migration_name.sql`, etc. Never reuse or skip a number.
  Inside each migration, after the live Postgres SQL, include the **ClickHouse version of the
  same query as a SQL comment** — keep it **always commented** so it never executes; it exists as
  a reference/port only. Example:
  ```sql
  -- 1_create_task.sql

  -- Postgres (runs)
  create table task ( ... );

  -- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
  -- CREATE TABLE task ( ... ) ENGINE = MergeTree ORDER BY (...);
  ```
- **Destructive actions** (deleting files/rows/branches, rewriting Git history, `DELETE`/`TRUNCATE`
  in Supabase): follow the hard rules in `~/CLAUDE.md` — stop and ask first, marked with `!!!`.
- **Don't edit `README.md`** as part of feature work unless asked; it documents the repo's
  Supabase/GitHub wiring.
