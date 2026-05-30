# Silk — Product Requirements Document (v3)

> Product name: **Silk** (formerly codename "Orbit" — the spec used "Orbit"; the repo and
> `README.md` use "Silk"). Rename freely.

An on-premise, organization-aware project execution tool. Day to day it's a dead-simple board
where a department boss creates tasks and delegates them through people. On top of that,
projects flow across departments via typed hand-offs and approval gates, with a shareholder
governance layer watching from above. Built to beat Jira on speed, simplicity, and
cross-functional coordination.

**Status:** v3 · **Owner:** Bezho · **Updated:** 2026-05-29

**v3 changes:** No predefined departments (Admin creates all; fresh install empty + first-run
setup). Added an explicit "Everyday Task Delegation" simple layer (boss creates → assigns →
reassigns through people, with history + checklists). Added strong role-tailored views for
every role: Member → My Work, Owner/PM → new Department Manager Dashboard, Shareholder →
Portfolio Dashboard. Phases adjusted so role views land early.

**v2 changes:** Shareholder/governance layer; departments as first-class entities, workstreams,
cross-department hand-offs & approval gates, portfolio dashboard, project flow view.

---

## 1. Vision & North Star

Teams don't abandon Jira for lack of features — they leave because it's slow, cluttered, and
blind to how organizations actually work. Real initiatives move across departments through
hand-offs and sign-offs (IT installs → Security approves → Legal clears → HR rolls out). Flat
tools force this into manual links and lost chat threads.

Silk's bet: be ruthlessly simple for the everyday 90% (a boss delegates a task through their
team), and uniquely smart for the cross-functional 10% (the tool understands departments,
hand-offs, and approval gates). Two north stars:

- **Speed & simplicity** — every action fast, no training needed. (If it feels like Jira, cut it.)
- **Cross-functional clarity** — the tool surfaces "who's blocking what" across departments
  automatically.

**One-line pitch:** A self-hosted tracker that's effortless for daily delegation and, when work
spans departments, flows it through hand-offs and approval gates while leadership watches the
whole portfolio live.

---

## 2. Goals & Non-Goals

### Goals

- Simple daily delegation is first-class: a department boss creates a task, assigns it to a
  member, and reassigns it through people as it progresses — with no knowledge of the flow
  engine required.
- Every role gets a great view of its work and progress (Member, Boss/PM, Shareholder — see §8).
- Shareholders monitor every project's health from a portfolio dashboard and initiate projects
  by assigning departments.
- Cross-department hand-offs and approval gates are first-class: downstream work auto-locks
  until upstream gates clear; each department sees exactly what's waiting on it.
- Fully on-premise via Docker; data never leaves the company's servers.

### Non-Goals (to stay lean)

- ❌ Scrum ceremonies, story points, velocity/burndown
- ❌ Custom field/issue-type builder (Jira's bloat trap)
- ❌ Sub-tasks deeper than one level (use a checklist instead)
- ❌ Plugin marketplace, time tracking
- ❌ Multi-org / multi-tenancy (single company)
- ❌ Free-form org-wide chat (communication is structured via hand-offs + task comments)
- ❌ Predefined/seeded departments — the system ships with none; the Admin creates them.

---

## 3. Roles

Silk has **org-level** roles and **department-level** roles. Access to a project's work is
driven by which department you're in and your role there. Shareholders and Admins see across
everything.

### Org-level roles

| Role | Capabilities |
|------|--------------|
| **Shareholder** | Governance/oversight. Portfolio dashboard across all projects. Create projects and assign departments. Monitor health, progress, bottlenecks, gates. Read-mostly on day-to-day tasks. |
| **Admin** | System administration: manage users, create/manage departments, org settings, org roles. Full access. |
| **Member** | Regular employee. Belongs to one or more departments; power comes from department role. |

### Department-level roles (per department a user belongs to)

| Role | Capabilities |
|------|--------------|
| **Owner** | The department "boss." Accountable; manages department membership; everything a PM can do. |
| **PM** | "Boss" of the work: creates/assigns/reassigns tasks, manages the workstream board, runs the Department Manager Dashboard, initiates hand-offs, and responds to approval gates. |
| **Member** | Works assigned tasks; reassigns onward when allowed; comments. |

**"Boss"** in this doc = a department's Owner or PM. Project initiation stays a governance gate:
only Shareholders/Admins create projects and assign departments. Departments then execute.

---

## 4. Core Concepts

- **Department** — a real org unit. There are no built-in departments. A fresh install has zero;
  the Admin creates each one (name, optional icon/color, owner, members) during first-run setup
  and thereafter. (IT, Security, Legal, etc. are only examples.)
- **Project** — created by a Shareholder/Admin. Spans one or more departments. Has health
  (On track / At risk / Off track), progress %, target date.
- **Workstream (`project_department`)** — one department's slice of a project, with its own
  Kanban board. The project = the set of workstreams + the flow connecting them.
- **Task** — a unit of work inside a workstream, assigned to a department member. Has priority,
  due date, labels, comments, assignment history, and an optional checklist.
- **Hand-off** — a structured transfer from Dept A to Dept B. Kind = `handoff` or `approval`.
  Has a status lifecycle + its own message thread (the cross-department communication channel).
- **Dependency / Gate** — task→task link (`blocks` | `handoff` | `approval`). An approval gate
  locks downstream tasks until the target department approves.

---

## 5. Everyday Task Delegation (the simple layer — the 90%)

Beneath all the cross-department machinery, daily use must feel like Trello/Asana — instant and
obvious. No gates, no flow knowledge needed.

The basic loop:

1. A boss (department Owner/PM) creates a task in their workstream — inline quick-add, type a
   title, press enter.
2. Assigns it to a member (assignee dropdown on the card).
3. As work progresses, the task passes through people: the boss (or current assignee, if
   allowed) reassigns it to the next person — e.g. doer → reviewer → approver. Each reassignment
   is recorded in **assignment history** on the task's activity timeline (who held it, who passed
   it, when).
4. Status moves across the board columns (To Do → In Progress → In Review → Done).
5. For multi-step work handled by one or more people, the task carries an optional **checklist**
   (each item can have its own assignee + done state) instead of nested sub-tasks.

This is the path most users live in. Cross-department hand-offs/gates (§6) only surface when a
project actually involves more than one department.

---

## 6. The Cross-Department Flow Model (the differentiator — the 10%)

A project is a directed flow of department workstreams connected by typed edges. The engine:

- Auto-locks downstream tasks while an upstream gate is unresolved.
- Routes each pending hand-off/approval into the target department's **Hand-off Inbox**.
- Surfaces the **bottleneck** — the department currently holding up the flow — on the portfolio
  dashboard.
- Audits every transition.

**Worked example — "Implement Tool X" (6 departments):**

```
1. Finance      Approve budget         ──gate──▶  unlocks downstream
2. Procurement  Purchase license       ──handoff──▶ IT
3. IT           Install & configure    ──handoff──▶ Security + Legal (parallel)
4a. Security    Security review        ──approval gate──▶ must approve
4b. Legal       Data/contract review   ──approval gate──▶ must approve
5. HR/Training  Prepare training+roll  (unlocks only after 4a AND 4b approve)
6. GO-LIVE      project complete

   ↺ Security or Legal "reject" → task returns to IT as changes_requested,
     downstream stays locked until re-submitted and re-approved.
```

### Edge types

| Edge | Meaning | Effect |
|------|---------|--------|
| **Hand-off** | A done → B starts | B's tasks unlock when A's source task is Done |
| **Approval gate** | B must sign off on A | Downstream locked until B approves; reject → `changes_requested` |
| **Parallel** | A and B both feed C | C unlocks only when all incoming gates clear |

---

## 7. Data Model (Postgres + Supabase RLS)

```
organization        (name, logo, settings, setup_complete)
profile             (user_id, name, avatar_url, org_role: shareholder|admin|member)
department          (name, description, icon, color)        -- ZERO rows on fresh install
department_member   (department_id, user_id, dept_role: owner|pm|member)
project             (name, key, description, created_by, status,
                     health: on_track|at_risk|off_track, start_date, target_date)
project_department  (project_id, department_id, lead_id, workstream_status)  -- a "workstream"
column              (project_department_id, name, position)
task                (project_id, project_department_id, column_id, key, title, description,
                     assignee_id, reporter_id, priority, due_date, position, locked bool)
checklist_item      (task_id, body, done bool, assignee_id, position)         -- multi-step tasks
dependency          (project_id, from_task_id, to_task_id, type: blocks|handoff|approval)
handoff             (project_id, from_department_id, to_department_id, source_task_id,
                     target_task_id, kind: handoff|approval,
                     status: pending|accepted|in_progress|approved|rejected|changes_requested,
                     created_by, resolved_by, note, created_at, resolved_at)
handoff_message     (handoff_id, author_id, body, created_at)
label / task_label  (per-project labels)
comment             (task_id, author_id, body)
activity            (scope, scope_id, actor_id, type, payload)
   -- type includes 'assigned'/'reassigned' → this IS the assignment history
attachment          (task_id, file_path, ...)               -- Phase 4
```

No seed data for departments — migrations create the schema but insert zero departments; the
first admin creates them via the UI. `organization.setup_complete` gates the first-run wizard.

**RLS (DB-enforced):**

- **Read** project/workstream/task → you're in an assigned department (or Shareholder/Admin).
- **Edit / assign / reassign** tasks → you're Owner/PM of that workstream's department (or Admin).
- **Approve / reject a gate** → Owner/PM of the target department (or Admin).
- **Create project / assign departments** → Shareholder or Admin.
- **Create / manage departments** → Admin.

---

## 8. Role-tailored views (every role sees its work clearly)

| Role | Their home view | Shows |
|------|-----------------|-------|
| **Member** | My Work | Their tasks across all projects, grouped by due date; personal progress stats (due today/this week, overdue, completed this week, completion ring); blocked flags; inline status change. |
| **Boss (Owner/PM)** | Department Manager Dashboard ⭐ | All of the department's tasks across every project; per-member workload (who's doing what, who's overloaded); counts by status; blocked/locked tasks; approvals/hand-offs waiting on the dept; quick-add + inline reassign. |
| **Shareholder** | Portfolio Dashboard | All projects, RAG health, % complete, current bottleneck department, gates awaiting approval. |
| **Admin** | All of the above + admin screens | Users, departments, org settings. |

---

## 9. Screens

- **Login**
- **First-run Setup** (Admin, fresh install) — create the org's first departments + invite users;
  clears `setup_complete`.
- **Shareholder Portfolio Dashboard** ⭐
- **Project Flow View** ⭐ — cross-department graph (signature screen).
- **Workstream Board (Kanban)** — a department's slice; quick-add, drag, inline assign/reassign.
- **Department Manager Dashboard** ⭐ — the boss's command center (per §8).
- **Hand-off Inbox** ⭐ — structured cross-department approvals/hand-offs.
- **Task Detail (slide-over)** — properties, checklist, dependencies/gates, comments, activity
  (assignment history).
- **My Work** — member's personal task + progress view.
- **Create Project (Shareholder)** — name, assign departments, sketch the flow.
- **Departments Admin** — create/manage departments (empty on fresh install) + members/roles.
- **Org Admin / Users** — directory, invite, org roles incl. Shareholder.

---

## 10. Permission Matrix (enforced via RLS)

| Action | Shareholder | Admin | Dept Owner | Dept PM | Member |
|--------|:-----------:|:-----:|:----------:|:-------:|:------:|
| Portfolio dashboard (all projects) | ✅ | ✅ | own projects | own projects | — |
| Department Manager Dashboard | — | ✅ | ✅ (own dept) | ✅ (own dept) | — |
| My Work (own tasks) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Create project + assign departments | ✅ | ✅ | ❌ | ❌ | ❌ |
| Create / manage departments | ❌ | ✅ | members only (own) | ❌ | ❌ |
| Create / assign / reassign tasks | ❌ | ✅ | ✅ (own dept) | ✅ (own dept) | reassign only* |
| Initiate hand-off to another dept | ❌ | ✅ | ✅ | ✅ | ❌ |
| Approve/reject an approval gate | ❌ | ✅ | ✅ (target dept) | ✅ (target dept) | ❌ |
| Manage users / org roles | ❌ | ✅ | ❌ | ❌ | ❌ |

\* Whether a member can pass a task onward themselves vs only the boss reassigning is
configurable; default allows reassign within the same department.

---

## 11. Architecture (on-premise)

Docker Compose on your server:

```
Next.js 14 (App Router, TS, Tailwind, shadcn/ui, dnd-kit, TanStack Query)
  └─ Flow engine: evaluates dependencies/gates, locks/unlocks tasks, routes hand-offs

Self-hosted Supabase: Postgres (+RLS) · GoTrue · PostgREST · Realtime · Storage · Kong
```

Realtime drives live boards, dashboards, and inbox badges. Single compose file, LAN-only, no
runtime internet egress. Nightly `pg_dump` backups.

---

## 12. Build Phases

| Phase | Scope |
|-------|-------|
| **0 — Foundation** | Docker + Supabase, schema + RLS, auth, profiles, first-run setup, Admin creates departments + members |
| **1 — Execution core + simple delegation** | Projects, workstreams, per-dept Kanban, tasks, drag-drop, quick-add, assignments, task slide-over, basic My Work |
| **2 — Flow engine** ⭐ | Dependencies, hand-offs, approval gates, task locking, Hand-off Inbox |
| **3 — Governance & role views** ⭐ | Portfolio Dashboard, Project Flow View, Department Manager Dashboard, enriched My Work (progress stats), project health + bottleneck detection |
| **4 — Polish** | Realtime everywhere, search, full activity, keyboard shortcuts, notifications |
| **5 — Later** | SSO/SAML, attachments, reporting/exports, flow templates, automations |

---

## 13. Assumptions & Open Decisions

- **No predefined departments.** Admin creates all; fresh install is empty; a first-run wizard
  guides initial department creation + user invites. ✅ (locked in v3)
- **Project creation = Shareholders/Admins only.** → Confirm, or let bosses propose projects.
- **Tasks assigned within the owning department**; reassignment passes through people in that
  department. Cross-dept individual assignment is out of MVP. → Confirm.
- **Approval gates are hard blocks vs advisory.** → Confirm (hard assumed).
- **Communication = structured hand-offs**, not free chat. → Confirm.
- **Auth:** email/password MVP, SSO later. **Notifications:** in-app MVP.
- A user can belong to **multiple departments** (assumed yes).

---

## 14. Workflow (design → build)

- Design first with `CLAUDE_DESIGN_PROMPTS.md` in Claude Design. Do the design system, then the
  three "great view" screens (Portfolio, Department Manager Dashboard, My Work) and the Flow View.
- Hand off designs into Claude Code.
- Build order: Phase 0 schema+RLS+first-run → Phase 1 boards/tasks/delegation/My Work →
  Phase 2 flow engine → Phase 3 governance + manager dashboard.
