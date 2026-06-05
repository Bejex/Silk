# E2E Harness Guide (for scenario authors)

A scenario is one file under `e2e/scenarios/<name>.mjs` (single-user) or `e2e/paired/<name>.mjs`
(multi-context). Run it with **`node e2e/run.mjs <name>`** — exit 0 = pass, non-zero = fail.
The runner launches one Chromium and calls your default export with `{ browser }`.

## Module contract

```js
export const meta = { name: "board", phase: 2, account: "owner1" /*, fakeMedia: true */ };
export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, "owner1");   // authenticated session (reused from .auth/)
  const page = await ctx.newPage();
  attachRecorders(page, bucket);                      // captures console/page errors + >=400 API/RLS responses
  try { /* ... drive UI, assert, record backend ... */ }
  catch (e) { step(r, "unexpected error", "fail", e?.message, await shot(page, meta.name + "_err")); }
  finally { await ctx.close(); }
  return finish(r, bucket);
}
```

Study `e2e/scenarios/smoke_portfolio.mjs` — it is the canonical template.

## Library API (import from `../lib/...`)

- `auth.mjs`: `contextFor(browser, accountKey, {permissions})` → authenticated BrowserContext (reuses cached session).
  `FAKE_MEDIA_ARGS` (already applied when `meta.fakeMedia`).
- `db.mjs`: `service()` → service-role client (**bypasses RLS — ground truth**). `asUser(account)` → a real
  user-JWT client (**RLS-correct** — for "can THIS user see/do it" + driving message edit/delete which have no UI).
- `result.mjs`: `newResult(name,account,phase)`, `step(r,name,'pass'|'fail',detail,screenshot)`,
  `backend(r,{query,mode:'service-role'|'user-scoped',expected,actual,pass})`, `created(r,table,id,tag)`, `finish(r,bucket)`.
- `artifacts.mjs`: `newBucket()`, `attachRecorders(page,bucket)`, `shot(page,label)` → screenshot path.
- `ui.mjs`: `gotoApp(page,'/path')`, `dragCardToColumn(page,taskKey,'doing')` (handles dnd-kit 5px threshold),
  `acceptDialogOnce(page,value)` / `dismissDialogOnce(page)` (for window.prompt/confirm).
- `waits.mjs`: `pollUntil(fn, pred, {timeout,interval,label})`, `sleep(ms)`.
- `manifest.mjs`: `record(table,id,extra)` — **call for every row you create** so cleanup can target it.
- `ids.mjs`: `ids()`, `profileId(email)`, `deptId(name)`.
- `scaffold.mjs`: `scaffold()` → `{ project:{id,key,name}, engPd, secPd, engDept, secDept, tasks:{A:{id,key},B:{id,key}} }`.
- `tag.mjs`: `tag('Foo')` → `"ZZTEST <runId> Foo"`, `prefix()`, `isTagged(s)`.

## Hard rules

1. **Additive + tagged only.** Any row you create must use `tag(...)` in its name/title/body and be passed to `record()`.
2. **Destructive features** (delete file/message, reject hand-off) run **only on rows you created this run**. Never
   delete/modify seeded rows (org `00000000-…`, projects TOOLX/RELO/ONB/ISO/WEB/ERP, their tasks/handoffs).
3. **Wait for async data** before asserting counts — pages hydrate then load via TanStack Query (e.g. portfolio shows
   "Loading projects…" first). Use `waitForSelector` / `pollUntil`, never bare timeouts for realtime.
4. **Don't modify app code or the shared lib.** Only add your own scenario file.
5. A scenario **passes** only when the UI behaved AND its backend assertion(s) agree. Negative tests pass only when the
   affordance is absent AND the user-scoped query is denied/empty while service-role confirms the row exists.

## Accounts (passwords in `.env` — `E2E_PASSWORD` for all `@silk.test`, `E2E_DANA_PASSWORD` for dana)

| key | role | dept (dept_role) |
|---|---|---|
| shareholder1 / shareholder2 | shareholder | — |
| admin1 / admin2 (+ dana) | admin | — |
| owner1 / owner2 | member | Engineering (owner) / Security (owner) |
| pm1 / pm2 | member | Engineering (pm) / Security (pm) |
| member1 / member2 | member | Engineering (member) / Security (member) |

Profile UUIDs are in `e2e/fixtures/ids.json` (use `profileId(email)`).

## Scaffold (created by seed.mjs — operate here, not on seeded projects)

ZZTEST project spans **Engineering + Security** with an Eng→Security approval edge.
- Eng board URL: `/projects/<scaffold.project.key>/board/<scaffold.engPd>`
- Tasks `ZZTEST-1` (todo), `ZZTEST-2` (doing) in the Eng workstream.
- member1 (Eng) and member2 (Security) are both implicit members of the ZZTEST **project channel** (`/projects/<key>/chat`).

## Backend tables/RPCs (from src/hooks/mutations.ts)

task(org_id,project_id,project_department_id,key,title,status,assignee_id,reporter_id,position) · checklist_item(task_id,body,done,position)
· comment(task_id,body,author_id) · handoff(from_department_id,to_department_id,kind 'approval'|'handoff',status,title,note,project_id,created_by)
· `resolve_handoff(p_handoff,p_decision 'approve'|'reject'|'changes',p_note)` (target-dept boss/admin only)
· message(conversation_id,author_id,body,edited_at,deleted_at) · conversation(kind,title,created_by) · conversation_member
· `allocate_file_version(p_parent_type,p_parent_id,p_project_id,p_name,p_size,p_mime)`→{storage_path} then storage.from('files').upload
· file/file_version · `restore_file_version(p_version)` · notification(recipient_id,scope,scope_id,read_at)
· `start_huddle(p_conversation_id)` · `join_meeting(p_meeting)` · `admit_participant(p_meeting,p_profile)` · `leave_meeting`
· department_member(department_id,profile_id,dept_role) · notification_preference(type,channel,enabled)

## Key selectors already extracted

- **Login**: `input[type=email]`, `input[type=password]`, `button[type=submit]` ("Sign in"); success → `/`.
- **Sidebar** (`.sidebar`): nav links `.side-link` (Portfolio, Projects, Departments, Messages, Notifications, People, Roles & access, Workspace, Hand-offs, Overview). Sign out = `.user-menu` (click). NOTE: the sidebar persona is **route-driven, not role-driven**.
- **Portfolio** (`/`): `.scr-portfolio`, `.topbar .title`="Portfolio", `.scard` stat cards, `.pcard` project cards (→ `/projects/<key>`), `.search` (⌘K).
- **Board** (`/projects/<key>/board/<projectDepartmentId>`): columns `.col[data-col="todo|doing|review|done"]`, count `.cn`; cards `.tcard[data-key="KEY"]` (locked = `.tcard.locked`, no reassign menu); quick-add `.col[data-col=todo] .qa input` (placeholder "Add a task…", Enter submits) — other columns: click `.add` (title "Add task") first; reassign `.av-trigger` (title "Assign / reassign") → `.amenu .aopt`; tabs `.proj-tabs .ptab` (Flow/Board/Hand-offs/Chat/Files).
- For any other screen, **read its source** under `app/(app)/...` or `src/components/...` to get exact selectors before writing assertions.
