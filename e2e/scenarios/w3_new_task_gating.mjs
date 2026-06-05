// W3 — "New task" gating on the project shell (app/(app)/projects/[key]/layout.tsx).
//
// The .ps-actions block (Share + New task) only renders when `canWrite` is true:
//   org_role === "admin"  OR  Owner/PM of ANY department on this project.
// (RLS enforces the same rule server-side on `task` insert.)
//
// Two authenticated contexts on the SAME scaffold project:
//   (a) admin1  -> canWrite TRUE  -> .ps-actions present; the "+ New task" .btn-primary
//       routes to /projects/<key>/board/<firstDeptId> (the first non-milestone workstream,
//       i.e. the Engineering project_department = scaffold.engPd).
//   (b) member1 -> plain Engineering member (not boss, not admin) -> canWrite FALSE ->
//       the WHOLE .ps-actions block (Share + New task) is ABSENT.
//
// BACKEND (positive control + RLS negative): member1 attempting to INSERT a `task` into
// the Engineering workstream is DENIED by RLS; service() then confirms NO task with our
// tag exists (so the denial is real, not a silent partial). If the insert ever lands, we
// record() it for cleanup and the backend assertion fails (reported as a bug).
//
// Hydration gates (so the member1 ABSENCE is genuine, not pre-hydration):
//   - topbar `.avatar.sm` text != "?"  => useMe() resolved (initials("?") fallback gone).
//   - `.proj-sub .ps-name` == project.name => useProject() resolved (nodes -> projectDeptIds).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w3_new_task_gating", phase: 4, account: "admin1" };

// Wait until the project shell has hydrated for THIS persona:
//  - useMe() resolved  => topbar avatar initials are not the "?" fallback.
//  - useProject() resolved => the sub-header project name matches.
async function waitShellHydrated(page, projectName) {
  await page.waitForSelector(".proj-sub .ps-name", { timeout: 20000 });
  await page
    .waitForFunction(
      (name) => {
        const av = document.querySelector(".topbar .avatar.sm")?.textContent?.trim();
        const ps = document.querySelector(".proj-sub .ps-name")?.textContent?.trim();
        return !!av && av !== "?" && ps === name;
      },
      projectName,
      { timeout: 25000 },
    )
    .catch(() => {});
}

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const projUrl = "/projects/" + sc.project.key;

  const ctxs = [];
  try {
    // Ground-truth org id for the scaffold project (used by both the RLS insert and as evidence).
    const { data: proj, error: projErr } = await service()
      .from("project")
      .select("org_id, name")
      .eq("id", sc.project.id)
      .single();
    const orgId = proj?.org_id;
    step(r, "fetch project org_id (service ground truth)", orgId ? "pass" : "fail",
      projErr ? projErr.message : `org_id=${orgId}`);

    // -------------------- (a) admin1: .ps-actions PRESENT, New task routes to board --------------------
    {
      const ctx = await contextFor(browser, "admin1");
      ctxs.push(ctx);
      const page = await ctx.newPage();
      attachRecorders(page, bucket);

      await gotoApp(page, projUrl);
      await waitShellHydrated(page, sc.project.name);

      // The write-affordance block must be present for an admin.
      const actions = page.locator(".proj-sub .ps-actions");
      await actions.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      const actionsPresent = (await actions.count()) > 0;
      step(r, "admin1: .ps-actions block present", actionsPresent ? "pass" : "fail",
        `ps-actions count=${await actions.count()}`);

      // The "+ New task" primary button inside .ps-actions.
      const newTaskBtn = page.locator(".proj-sub .ps-actions .btn-primary", { hasText: "New task" });
      const newTaskPresent = (await newTaskBtn.count()) > 0;
      step(r, "admin1: '+ New task' .btn-primary present", newTaskPresent ? "pass" : "fail",
        `btn count=${await newTaskBtn.count()}`);

      // Also confirm the Share secondary button is part of the same block (positive evidence
      // the full write group rendered, not a stray button).
      const shareBtn = page.locator(".proj-sub .ps-actions .btn-secondary", { hasText: "Share" });
      step(r, "admin1: 'Share' .btn-secondary present in .ps-actions",
        (await shareBtn.count()) > 0 ? "pass" : "fail", `share count=${await shareBtn.count()}`);

      r.evidence.screenshots.push(await shot(page, "w3_admin1_actions"));

      // Click "+ New task" -> must route to /projects/<key>/board/<firstDeptId>.
      // firstDeptId is the first non-milestone workstream's project_department.id = scaffold.engPd.
      if (newTaskPresent) {
        await newTaskBtn.first().click();
        await page
          .waitForFunction(() => /\/board\/[0-9a-f-]+/.test(location.pathname), null, { timeout: 20000 })
          .catch(() => {});
        const path = new URL(page.url()).pathname;
        const expected = `/projects/${sc.project.key}/board/${sc.engPd}`;
        const routedOk = path === expected;
        step(r, "admin1: '+ New task' routes to board/<engPd>", routedOk ? "pass" : "fail",
          `path=${path} expected=${expected}`);
        r.evidence.screenshots.push(await shot(page, "w3_admin1_board"));
      } else {
        step(r, "admin1: '+ New task' routes to board/<engPd>", "fail", "button absent — cannot click");
      }
    }

    // -------------------- (b) member1: .ps-actions ABSENT --------------------
    {
      const ctx = await contextFor(browser, "member1");
      ctxs.push(ctx);
      const page = await ctx.newPage();
      attachRecorders(page, bucket);

      await gotoApp(page, projUrl);
      await waitShellHydrated(page, sc.project.name);

      // Sanity: the page actually loaded the Flow shell (tabs present) for member1 — so an
      // absent .ps-actions is a real gate, not a blank/failed page.
      const tabsPresent = (await page.locator(".proj-sub .proj-tabs .ptab").count()) > 0;
      step(r, "member1: project shell rendered (.proj-tabs present)", tabsPresent ? "pass" : "fail",
        `ptab count=${await page.locator(".proj-sub .proj-tabs .ptab").count()}`);

      // Confirm useMe() resolved for member1 (avatar initials != "?") so the absence is post-hydration.
      const avatarTxt = (await page.locator(".topbar .avatar.sm").first().textContent())?.trim();
      step(r, "member1: useMe() hydrated (topbar avatar != '?')", avatarTxt && avatarTxt !== "?" ? "pass" : "fail",
        `avatar='${avatarTxt}'`);

      // The whole .ps-actions block (Share + New task) must be ABSENT.
      const actionsCount = await page.locator(".proj-sub .ps-actions").count();
      const newTaskCount = await page.locator(".proj-sub .ps-actions .btn-primary", { hasText: "New task" }).count();
      const shareCount = await page.locator(".proj-sub .ps-actions .btn-secondary", { hasText: "Share" }).count();
      r.evidence.screenshots.push(await shot(page, "w3_member1_no_actions"));
      step(r, "member1: .ps-actions block ABSENT", actionsCount === 0 ? "pass" : "fail",
        `ps-actions=${actionsCount} newTask=${newTaskCount} share=${shareCount}`);
      step(r, "member1: NO '+ New task' button anywhere in sub-header",
        newTaskCount === 0 ? "pass" : "fail", `newTask buttons=${newTaskCount}`);
    }

    // -------------------- BACKEND: member1 task INSERT must be RLS-DENIED --------------------
    // Positive control: the row must NOT exist afterwards (service() ground truth).
    const ntKey = tag("NT").replace(/\s+/g, "-"); // task.key is a short identifier; keep it tagged + compact.
    const ntTitle = tag("newtask-denied");
    const memberSb = await asUser(byKey("member1"));
    const { data: ins, error: insErr } = await memberSb
      .from("task")
      .insert({
        org_id: orgId,
        project_id: sc.project.id,
        project_department_id: sc.engPd,
        key: ntKey,
        title: ntTitle,
        status: "todo",
        reporter_id: profileId("member1@silk.test"),
      })
      .select("id")
      .single();

    const denied = !!insErr;
    // If it accidentally inserted, record it for cleanup and flag the bug.
    if (!denied && ins?.id) {
      record("task", ins.id, { tag: ntTitle });
      created(r, "task", ins.id, ntTitle);
    }
    backend(r, {
      query: `member1 (user-scoped) INSERT task into engPd workstream (title="${ntTitle}")`,
      mode: "user-scoped",
      expected: "ERROR — plain member cannot create tasks (RLS task_insert: dept boss/admin only)",
      actual: insErr ? `denied: ${insErr.message}` : `ALLOWED (inserted id=${ins?.id})`,
      pass: denied,
    });
    step(r, "member1 task INSERT denied by RLS", denied ? "pass" : "fail",
      insErr ? insErr.message : "INSERT unexpectedly succeeded");

    // service() ground truth: no task with our tag exists (denial was real, nothing partial landed).
    const { data: svcRows } = await service().from("task").select("id, title").eq("title", ntTitle);
    const noRow = (svcRows?.length ?? 0) === 0;
    backend(r, {
      query: `service() select task where title="${ntTitle}"`,
      mode: "service-role",
      expected: "0 rows — member1's denied insert created nothing",
      actual: `${svcRows?.length ?? 0} row(s)`,
      pass: noRow,
    });
    step(r, "no member1-authored task exists (positive control)", noRow ? "pass" : "fail",
      `rows=${svcRows?.length ?? 0}`);
  } catch (e) {
    const p = ctxs.length ? await ctxs[ctxs.length - 1].newPage().catch(() => null) : null;
    step(r, "unexpected error", "fail", e?.message, p ? await shot(p, "w3_error") : undefined);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
  }

  return finish(r, bucket);
}
