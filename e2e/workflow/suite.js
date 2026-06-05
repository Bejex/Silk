export const meta = {
  name: "silk-e2e-suite",
  description: "Author + run + verify exhaustive Playwright E2E scenarios across all roles for Silk/Orbit",
  phases: [
    { title: "Single-user" },
    { title: "Paired" },
    { title: "Destructive" },
    { title: "Verify" },
  ],
};

const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    scenario: { type: "string" },
    status: { type: "string", enum: ["pass", "fail", "blocked"] },
    file: { type: "string" },
    stepsPassed: { type: "integer" },
    stepsTotal: { type: "integer" },
    backendPassed: { type: "integer" },
    backendTotal: { type: "integer" },
    bugs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          severity: { type: "string", enum: ["P0", "P1", "P2", "polish"] },
          title: { type: "string" },
          detail: { type: "string" },
          evidence: { type: "string" },
        },
        required: ["severity", "title", "detail"],
      },
    },
    notes: { type: "string" },
  },
  required: ["scenario", "status", "stepsPassed", "stepsTotal", "bugs", "notes"],
};

const VERIFY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    scenario: { type: "string" },
    confirmedRealBug: { type: "boolean" },
    severity: { type: "string", enum: ["P0", "P1", "P2", "polish", "none"] },
    explanation: { type: "string" },
  },
  required: ["scenario", "confirmedRealBug", "severity", "explanation"],
};

const PREAMBLE = `You are testing the Silk/Orbit app (Next.js 14 + self-hosted Supabase) end-to-end in a REAL browser via Playwright.
Working directory: /Users/bezhomatiashvili/Desktop/ProjectManagement (repo root). The dev server is ALREADY running at http://localhost:3000 — do NOT start, stop, or restart it. Do NOT modify app source or e2e/lib/* — only add YOUR OWN scenario file.

STEP 1 — read these first (they are the source of truth):
  - e2e/HARNESS.md  (module contract, library API, accounts, ZZTEST scaffold, hard rules, key selectors)
  - e2e/scenarios/smoke_portfolio.mjs  (the canonical WORKING template — mirror its structure exactly)

STEP 2 — write your scenario file at the path given in the task, following the template:
  newResult/step/backend/created/finish from ../lib/result.mjs, attachRecorders/newBucket/shot from ../lib/artifacts.mjs,
  contextFor from ../lib/auth.mjs, asUser/service from ../lib/db.mjs, gotoApp/dragCardToColumn/acceptDialogOnce from ../lib/ui.mjs,
  pollUntil from ../lib/waits.mjs, record from ../lib/manifest.mjs, ids/profileId/deptId from ../lib/ids.mjs,
  scaffold from ../lib/scaffold.mjs, tag/prefix from ../lib/tag.mjs.

STEP 3 — run it:  node e2e/run.mjs <name>   (exit 0 = pass). Read the written result JSON at
  e2e/artifacts/<runId>/results/<name>.json (runId is in e2e/.run-id). Iterate up to ~5 times: for selectors, READ the
  page/component source under app/(app)/... or src/components/...; for timing, use waitForSelector / pollUntil (never bare sleeps).

HARD RULES:
- Additive + tagged ONLY. Every row you create must include tag(...) in its name/title/body AND be passed to record(table,id).
  Operate on the ZZTEST scaffold from scaffold(); NEVER mutate or delete seeded rows (org 00000000-..., projects TOOLX/RELO/ONB/ISO/WEB/ERP and their tasks/handoffs).
- A scenario PASSES only when the UI behaved AND a backend assertion confirms it. Use service() for ground truth, asUser() for RLS-correct visibility.
  A NEGATIVE test passes only when the affordance is ABSENT in the UI AND the user-scoped query is denied/empty WHILE service() confirms the row exists.
- If you hit a genuine APP bug (UI broken, RLS hole, JS error, missing feature), do NOT keep fighting the test: record a failing step + screenshot, and report it as a bug with a severity. Distinguish a real app bug from your own test-authoring mistake — only real app behavior counts as a bug.

RETURN: the structured result only — scenario, status (pass|fail|blocked; blocked = a precondition/feature is genuinely missing, explain in notes),
stepsPassed/stepsTotal, backendPassed/backendTotal, bugs[] (each severity P0|P1|P2|polish + title + detail + evidence path), and notes (what you exercised + anything surprising).`;

// ---- Scenario specs ----------------------------------------------------------
const SINGLE = [
  {
    name: "auth_session",
    account: "(none/fresh)",
    spec: `AUTH + SESSION (use RAW contexts, NOT contextFor — this tests login itself).
1) browser.newContext() (unauthenticated) → gotoApp(page,"/") → assert it REDIRECTS to /login (page.waitForURL /login).
2) In that context, log in via the real form (input[type=email], input[type=password], button[type=submit]) as admin1@silk.test (password = process.env.E2E_PASSWORD, or import { PASSWORD } from ../fixtures/accounts.mjs); assert redirect to "/" and the sidebar (.sidebar) renders.
   NOTE: there can be a dev hydration race where an early click does a native GET to /login? — mirror the retry approach in e2e/lib/auth.mjs loginAndSave (wait for hydration, retry).
3) Sign out: click the sidebar .user-menu → assert redirect back to /login. (Then re-login isn't needed.)
4) Negative: in a fresh context, gotoApp("/handoffs") while logged out → assert redirect to /login.
Backend: none required (this is the auth flow). Steps + screenshots are the evidence.`,
  },
  {
    name: "board",
    account: "owner1",
    spec: `KANBAN BOARD as owner1 (Engineering boss) on the ZZTEST project's Engineering workstream.
const s = scaffold(); board URL = "/projects/"+s.project.key+"/board/"+s.engPd . Wait for .tcard to appear.
1) Quick-add: type tag("Board QA") into '.col[data-col="todo"] .qa input' (placeholder "Add a task…") then press Enter. pollUntil the DB (service()) shows a task in s.engPd with that exact title and status 'todo'; record("task", id). Also assert a card with that title renders.
2) Drag: dragCardToColumn(page, s.tasks.A.key /* ZZTEST-1 */, "doing"). pollUntil service() shows task s.tasks.A.id status==='doing'.
3) Reassign ZZTEST-2 (s.tasks.B.key): click its '.tcard[data-key=...] .av-trigger', then in '.amenu' click the '.aopt' for member1 (profileId("member1@silk.test")). Assert service() task s.tasks.B.id assignee_id === that id, AND an activity row exists (table 'activity', scope 'task'/scope_id = task id, type in assigned/reassigned).
4) Open task: click a card → assert URL becomes /tasks/<key>.
backend: confirm all three writes. Wait for async (board shows "Loading board…" first).`,
  },
  {
    name: "task_slideover",
    account: "owner1",
    spec: `TASK DETAIL as owner1. READ app/(app)/tasks/[key]/page.tsx for exact selectors first.
Navigate to /tasks/<scaffold().tasks.A.key> (ZZTEST-1).
Exercise and backend-verify each: (a) edit the title (append " "+prefix()) — assert task.title updated; (b) add a checklist item tag("step") — assert checklist_item row (done=false); toggle it — assert done=true; (c) add a comment tag("comment body") — assert comment row (author_id = owner1); (d) attach a file to the task: upload e2e/fixtures/media/zztest.txt via the attachments UI (hidden input[type=file] → setInputFiles) — assert a file row (parent_type 'task', parent_id task id) + file_version v1 + a storage.objects row at the version's storage_path; record("file", id).
If any control is missing in the UI, read the source to confirm, and report as a bug/blocked with detail.`,
  },
  {
    name: "projects_flow",
    account: "admin1",
    spec: `PROJECT FLOW VIEW as admin1. From portfolio ("/") click the ZZTEST project card (.pcard whose text includes scaffold().project.key) → /projects/<key>. READ app/(app)/projects/[key]/page.tsx for selectors. Assert the flow view renders the project name and BOTH workstream nodes (Engineering and Security) and the project tabs (.proj-tabs: Flow/Board/Hand-offs/Chat/Files). Backend: service() select project_department for the project → assert 2 non-milestone workstreams (Eng+Security) — matches what's shown. Wait for async load.`,
  },
  {
    name: "departments_manage",
    account: "owner1",
    spec: `DEPARTMENT MANAGER DASHBOARD as owner1. Navigate to "/departments/"+deptId("Engineering")+"/manage". READ app/(app)/departments/[id]/manage/page.tsx for selectors. Assert the overview renders (department name "Engineering" + whatever stat/section blocks exist). Backend: service() confirm department_member rows for Engineering include owner1/pm1/member1. Report blocked if the route 404s.`,
  },
  {
    name: "departments_list",
    account: "admin1",
    spec: `DEPARTMENTS LIST + MEMBER MGMT as admin1. READ app/(app)/departments/page.tsx for selectors.
1) Navigate to /departments; assert the 12 seeded departments render. 2) Create a department named tag("Dept") (use the create UI; if it opens a form, fill name + pick icon/color); assert a department row with that name exists (service()); record("department", id). 3) Add a member: into your new dept add member2 (profileId) as 'member'; assert department_member row; record("department_member", id). 4) Remove THAT member you just added; assert the row is gone. Do NOT delete the department (leave for cleanup) and do NOT touch seeded departments/members. Wait for async lists.`,
  },
  {
    name: "handoffs_view",
    account: "owner2",
    spec: `HAND-OFFS INBOX as owner2 (Security boss). READ app/(app)/handoffs/page.tsx for selectors. Navigate to /handoffs; assert the list renders (seeded handoffs + any ZZTEST ones). Click an item and assert the detail panel (.det-actions with Approve/Request changes/Reject buttons) is visible for a hand-off whose target dept is Security (owner2 is the target boss). Do NOT actually approve/reject here (that's covered elsewhere). Backend: service() select handoff where to_department_id = Security dept → non-empty; confirm the UI count is consistent. Wait for async.`,
  },
  {
    name: "chat_project",
    account: "owner1",
    spec: `PROJECT CHAT as owner1. READ src/components/conversation/ConversationPane.tsx + Composer.tsx for selectors (data-composer, data-send). Navigate to "/projects/"+scaffold().project.key+"/chat". Wait for the conversation to load. Type tag("hello chat") into the composer and send (data-send button or Enter). Assert the message appears in the thread UI, AND service() shows a message row (body = that text, conversation = the project channel for this project). record("message", id). Find the channel conversation via service(): conversation kind 'channel_project' linked to the project (read migration 23 / queries if needed).`,
  },
  {
    name: "messages_dm",
    account: "member1",
    spec: `DIRECT MESSAGE as member1. READ src/components/messages/MessagesView.tsx + src/components/NewMessagePopover.tsx for selectors. Navigate to /messages. Start a NEW DM with member2 (the New message / compose affordance → pick member2). Send tag("dm hello"). Assert: service() shows a conversation kind='dm' created_by member1 with members {member1,member2}; record("conversation", id) and the message row. Assert the message shows in the UI. Wait for async.`,
  },
  {
    name: "files",
    account: "owner1",
    spec: `FILES + VERSIONING as owner1 on the ZZTEST project. READ app/(app)/projects/[key]/files/page.tsx + src/components/files/FileRow.tsx + VersionHistoryModal.tsx for selectors. Navigate to "/projects/"+scaffold().project.key+"/files".
1) Upload e2e/fixtures/media/zztest.txt (hidden input[type=file] → setInputFiles); assert file row + file_version v1 + storage.objects at storage_path; record("file", id).
2) Re-upload e2e/fixtures/media/zztest-v2.txt but RENAMED to the same name "zztest.txt" (copy/rename so the upload uses the same filename) → a SECOND version; assert file_version count=2 for that file and file.current_version_id points to v2.
3) Rename the file (the rename uses window.prompt → acceptDialogOnce(page, tag("renamed.txt")) before clicking rename); assert file.name updated.
4) Open version history; restore v1; assert file.current_version_id points back to v1's id.
5) Download: click download → it opens a signed URL via popup (page.waitForEvent('popup')); assert the URL matches /storage/v1/object/sign/files/...?token= .
6) Delete the file (window.confirm → acceptDialogOnce) ; assert file row + its file_version rows are gone.
Operate ONLY on this file you created.`,
  },
  {
    name: "command_palette",
    account: "admin1",
    spec: `COMMAND PALETTE / SEARCH as admin1. READ src/components/CommandPalette.tsx for the open shortcut + selectors. Navigate to "/". Open the palette (likely Meta+K / Control+K — confirm in source). Type a query (e.g. "ZZTEST" or a seeded project like "Website"). Assert results render and selecting one navigates appropriately. Backend: none strictly required; if it queries via an RPC (migration 17 command_palette_search), you may assert results match. Report blocked if the palette is a stub.`,
  },
  {
    name: "settings_notify",
    account: "member1",
    spec: `NOTIFICATION PREFERENCES as member1. READ app/(app)/settings/notifications/page.tsx for selectors. Navigate to /settings/notifications. Toggle one (type,channel) switch OFF. Assert a notification_preference row (profile_id = member1, that type+channel, enabled=false) via service(); record it. Then toggle it back ON (cleanup). Also exercise the global pause toggle if present (assert notification_setting row), then unset. Wait for async.`,
  },
  {
    name: "notifications_inbox",
    account: "member1",
    spec: `NOTIFICATIONS INBOX as member1. READ app/(app)/notifications/page.tsx for selectors. Navigate to /notifications. Assert the list renders (it may be empty — that's fine, assert the empty state then). If there are unread rows, click "mark all read" (or per-row) and assert service() shows read_at set for member1's rows. The sidebar bell badge (.side-link bell count) should reflect unread. Do not fail on an empty inbox — assert the page works.`,
  },
  {
    name: "roles_users",
    account: "admin1",
    spec: `ADMIN PAGES as admin1. Navigate to /roles and /users; assert each renders its main content (READ app/(app)/roles/page.tsx and app/(app)/users/page.tsx for a stable selector + heading). Backend: /users should list org profiles — assert the rendered people count matches service() profile count for the org (or at least > 0). These are admin-only screens; just smoke that they load and show data.`,
  },
  {
    name: "rls_eng_vs_security",
    account: "member1",
    spec: `RLS NEGATIVE — Engineering member must NOT see Security data. As member1 (Engineering):
1) user-scoped (asUser(member1)) select task joined to project_department where department_id = deptId("Security") → expect 0 rows; service() same join → expect > 0 (seeded Security tasks exist). This proves RLS isolation (empty because RLS, not because absent).
2) UI: navigate to the Security workstream board of the ZZTEST project: "/projects/"+scaffold().project.key+"/board/"+scaffold().secPd . Assert member1 sees NO task cards there (the Security workstream tasks/visibility are denied) — i.e. board loads but shows zero ZZTEST Security cards, or the data query returns empty. Screenshot.
PASS = UI shows nothing for Security AND user-scoped query empty AND service() non-empty.`,
  },
  {
    name: "rls_member_approve",
    account: "member1",
    spec: `RLS NEGATIVE — a member must NOT approve a gate. Setup: as owner1 (asUser(owner1)) INSERT a hand-off (table 'handoff', kind 'approval', status 'pending', from_department_id = Eng, to_department_id = Security, project_id = scaffold().project.id, title tag("gate-neg"), created_by = owner1 profile id); record("handoff", id).
Then: (a) as member1 (asUser(member1)) call rpc('resolve_handoff', { p_handoff: id, p_decision: 'approve', p_note: '' }) → expect an ERROR (role check). service() confirms handoff.status still 'pending'.
(b) UI: as member1 navigate to /handoffs, open that hand-off, and assert NO Approve button (.det-actions .btn-approve absent) for member1.
PASS = RPC denied AND status still pending AND UI affordance absent.`,
  },
  {
    name: "rls_nonmember_dm",
    account: "member1",
    spec: `RLS NEGATIVE — a non-member must NOT read a DM. Setup: as owner1 create a DM with owner2 (insert conversation kind 'dm' created_by owner1, then conversation_member rows for owner1+owner2; mirror useStartOrCreateDm in src/hooks/mutations.ts), and send one message tag("secret dm"); record conversation+message ids.
Then as member1 (asUser(member1)): select message where conversation_id = that DM → expect 0 rows (RLS); select conversation by id → expect 0/denied. service() confirms the message + conversation DO exist. UI (optional): navigate to /messages/<dmId> and assert member1 cannot read it.
PASS = member1 user-scoped reads empty/denied AND service() confirms existence.`,
  },
];

const PAIRED = [
  {
    name: "realtime_handoff",
    spec: `PAIRED — realtime hand-off + approval (owner1 creates, owner2 approves). Write e2e/paired/realtime_handoff.mjs.
Open TWO contexts: ctxA = contextFor(browser,"owner1"), ctxB = contextFor(browser,"owner2"); pageB on /handoffs (READ app/(app)/handoffs/page.tsx for selectors).
1) As owner1 create a hand-off (UI HandoffComposer if straightforward — READ src/components/HandoffComposer.tsx — else asUser(owner1) insert into 'handoff': kind 'approval', pending, Eng→Security, project scaffold().project.id, title tag("rt-gate"), created_by owner1). record it.
2) pollUntil pageB's /handoffs UI shows the new hand-off title (realtime or refetch within ~15s) — this verifies live propagation.
3) As owner2 in the UI, open it and click Approve (.btn-approve; may require confirm). Assert service() handoff.status='approved', resolved_by = owner2 profile id, and a handoff_message system row (is_system true) exists.
PASS = owner2 saw it live AND approval persisted.`,
  },
  {
    name: "realtime_chat",
    spec: `PAIRED — realtime chat in the ZZTEST project channel (member1 + member2 are both implicit members). Write e2e/paired/realtime_chat.mjs.
ctxA=contextFor(browser,"member1"), ctxB=contextFor(browser,"member2"); both navigate to "/projects/"+scaffold().project.key+"/chat". READ src/components/conversation/ConversationPane.tsx, Composer.tsx, TypingIndicator.tsx.
1) member1 sends tag("rt chat"); pollUntil member2's thread DOM shows that text (realtime).
2) Typing: member1 types into the composer (fire keystrokes for ~3s); assert member2 sees a typing indicator (.typing or TypingIndicator element) within ~6s.
3) Mention: member1 sends a message mentioning member2 (type "@" then pick member2 from the [data-mpop] popover, then send). Assert service() shows a notification row for member2 (recipient_id = member2, scope 'message' or similar) within ~10s, and the message body stores the @[[uuid]] token.
record created messages. PASS = live receive + typing + mention notification.`,
  },
  {
    name: "meeting_mesh",
    spec: `PAIRED — WebRTC huddle mesh (owner1 host, owner2 joins). Write e2e/paired/meeting_mesh.mjs and set "export const meta = { name:'meeting_mesh', fakeMedia:true }" so run.mjs launches with fake camera/mic.
READ src/components/meeting/MeetingRoom.tsx, MeetingController.tsx, CallBanner.tsx, LobbyModal.tsx and src/hooks/meetingSignaling.ts and src/hooks/mutations.ts (useStartHuddle/useJoinMeeting/useAdmitParticipant) to learn how a huddle starts/joins and the room selectors (data-mr, data-local, video.feed, .mr-conn, aria-label "Toggle microphone"/"Toggle camera").
Both contexts MUST grant media: contextFor(browser, key, { permissions:["camera","microphone"] }).
1) As owner1 start a huddle on the ZZTEST project channel conversation (simplest: asUser(owner1).rpc('start_huddle',{p_conversation_id: <project channel id>}) to create the live meeting, then navigate pageA to the meeting room route for that meeting id — confirm the route from MeetingController/MeetingRoom). record("meeting", id).
2) As owner2 join (rpc('join_meeting') and/or the Join button; admit from lobby if required via admit_participant). Navigate pageB into the room.
3) Assert peer connectivity from BOTH pages: a remote video.feed exists with a live track (evaluate: el.srcObject && el.srcObject.getVideoTracks().length>0 && el.readyState>=2 && el.videoWidth>0) AND the connection badge (.mr-conn) resolves to a good/"Strong" state within ~25s.
4) Toggle mic and camera (the aria-labelled buttons) and assert state reflects (button state / track enabled). Screenshot both rooms.
This is the hardest scenario — if media never connects on localhost, capture detailed evidence and report what failed (P1) rather than hanging. Use generous timeouts.`,
  },
];

const DESTRUCTIVE = [
  {
    name: "handoff_reject",
    spec: `DESTRUCTIVE (own rows only) — reject a hand-off as owner2. Write e2e/scenarios/handoff_reject.mjs.
Setup: as owner1 insert a NEW hand-off (kind 'approval', pending, Eng→Security, project scaffold().project.id, title tag("reject-gate"), created_by owner1); record it.
As owner2 via the UI (/handoffs, READ the page for the reject/request-changes flow — a note/textarea is required then a confirm button) reject it with a note tag("rejecting"). Assert service() handoff.status='rejected', resolved_by = owner2, and a handoff_message system row with system_kind 'reject'. Operate only on this hand-off.`,
  },
  {
    name: "chat_edit_delete",
    spec: `DESTRUCTIVE (own rows only) — message edit + soft-delete. Write e2e/scenarios/chat_edit_delete.mjs.
As owner1 in the ZZTEST project channel ("/projects/"+scaffold().project.key+"/chat"), send a message tag("to-edit"); record it. Message edit/delete have NO UI button, so drive them via asUser(owner1): update message set body=tag("edited body"), edited_at=now → assert UI re-renders showing the edited body and an "(edited)" marker (the pane reads realtime); then update deleted_at=now → assert the UI shows the muted "Message deleted" placeholder. Backend-assert edited_at and deleted_at are set. Note clearly that edit/delete are UNWIRED in the UI (an app gap) — report as a polish bug.`,
  },
];

// ---- Orchestration -----------------------------------------------------------
function agentFor(s, phase) {
  const path = phase === "Paired" ? `e2e/paired/${s.name}.mjs` : `e2e/scenarios/${s.name}.mjs`;
  const prompt = `${PREAMBLE}

=== YOUR SCENARIO: ${s.name} (account: ${s.account || "see spec"}) ===
Write the file at: ${path}
${s.spec}`;
  return agent(prompt, { label: s.name, phase, schema: RESULT_SCHEMA });
}

phase("Single-user");
const singleResults = await parallel(SINGLE.map((s) => () => agentFor(s, "Single-user")));

phase("Paired");
const pairedResults = await parallel(PAIRED.map((s) => () => agentFor(s, "Paired")));

phase("Destructive");
const destructiveResults = [];
for (const s of DESTRUCTIVE) destructiveResults.push(await agentFor(s, "Destructive"));

// Adversarially verify every reported bug / failure.
phase("Verify");
const all = [...singleResults, ...pairedResults, ...destructiveResults].filter(Boolean);
const toVerify = all.filter((r) => r && (r.status === "fail" || (r.bugs && r.bugs.length)));
const verifications = await parallel(
  toVerify.map((r) => () =>
    agent(
      `You are an adversarial verifier for the Silk/Orbit E2E suite. Working dir: /Users/bezhomatiashvili/Desktop/ProjectManagement (repo root).
A scenario reported a failure/bug. INDEPENDENTLY determine whether it is a REAL app bug versus a test-authoring artifact (bad selector, missing wait, wrong assumption).
Read the scenario file (e2e/scenarios/${r.scenario}.mjs or e2e/paired/${r.scenario}.mjs), its result JSON (e2e/artifacts/<runId>/results/${r.scenario}.json; runId in e2e/.run-id), the relevant app source, and re-run "node e2e/run.mjs ${r.scenario}" if useful. You may query the DB via the Supabase MCP (execute_sql) for ground truth. Do not modify app code.
Reported bugs: ${JSON.stringify(r.bugs || [])}. Notes: ${JSON.stringify(r.notes || "")}.
Return: scenario, confirmedRealBug (true only if a genuine app defect), severity, explanation (cite the file/line or DB evidence).`,
      { label: `verify:${r.scenario}`, phase: "Verify", schema: VERIFY_SCHEMA }
    )
  )
);

return {
  single: singleResults.filter(Boolean),
  paired: pairedResults.filter(Boolean),
  destructive: destructiveResults.filter(Boolean),
  verifications: verifications.filter(Boolean),
};
