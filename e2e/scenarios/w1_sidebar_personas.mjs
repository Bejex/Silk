// W1 — ROLE-BASED sidebar. The nav group set is driven by the signed-in user's
// org_role (admin / shareholder / member), with a dept boss (Owner/PM) getting the
// extra "Manage" items appended. This scenario opens FOUR authenticated contexts
// (admin1, shareholder1, owner1=Eng boss, member1=plain Eng member), reads the
// .sb-nav .side-link label set + .sb-sec group labels for each, and asserts the
// per-role item presence/absence (notably: NO "Notifications" item for anyone).
//
// Live counts: for shareholder1 and member1 we read the Projects + Departments
// .count badges in the sidebar and compare them to asUser(persona) row counts for
// project/department — proving the badges are live and role-scoped (not hardcoded).
//
// Read-only: this scenario creates NO rows (nothing to tag/record/cleanup).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser } from "../lib/db.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w1_sidebar_personas", phase: 4, account: "admin1" };

// Collect the sidebar nav label set + group-section labels for the page's current
// view. Labels come from the *text nodes only* of each `.sb-nav .side-link` so the
// numeric .count / .badge-n child spans don't pollute the label. We scope to
// `.sb-nav` to exclude the footer Theme toggle (also a `.side-link`).
async function readSidebar(page) {
  await page.waitForSelector(".sidebar", { timeout: 20000 });
  // The nav group set is derived from useMe()'s profile.org_role + memberships. Before
  // useMe resolves, the Sidebar falls back to org_role="member" (the plain Workspace
  // group), and the user block name reads "Loading…". So the real hydration gate is the
  // user block showing the signed-in profile name (not "Loading…") — only then does the
  // role-correct nav (and its live counts) reflect the actual user.
  await page
    .waitForFunction(
      () => {
        const nm = document.querySelector(".sidebar .user-menu .meta .nm")?.textContent?.trim();
        const links = document.querySelectorAll(".sidebar .sb-nav .side-link");
        return links.length > 0 && !!nm && nm !== "Loading…";
      },
      null,
      { timeout: 25000 },
    )
    .catch(() => {});
  return page.evaluate(() => {
    const labelOf = (el) =>
      Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join("")
        .replace(/\s+/g, " ")
        .trim();
    const links = Array.from(document.querySelectorAll(".sidebar .sb-nav .side-link"));
    const labels = links.map(labelOf).filter(Boolean);
    const sections = Array.from(document.querySelectorAll(".sidebar .sb-sec")).map((e) =>
      (e.textContent || "").trim(),
    );
    return { labels, sections };
  });
}

// Read the numeric .count badge for a given nav label (returns null if the badge is
// absent — which happens when the live count resolves to 0/undefined). The
// useProjects/useDepartments queries hydrate a tick after useMe, so wait (best-effort)
// for at least one .count badge to appear before reading.
async function readCount(page, label) {
  await page
    .waitForFunction(() => document.querySelector(".sidebar .sb-nav .side-link .count"), null, {
      timeout: 15000,
    })
    .catch(() => {});
  return page.evaluate((lbl) => {
    const links = Array.from(document.querySelectorAll(".sidebar .sb-nav .side-link"));
    const norm = (s) =>
      Array.from(s.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join("")
        .replace(/\s+/g, " ")
        .trim();
    const link = links.find((l) => norm(l) === lbl);
    if (!link) return null;
    const c = link.querySelector(".count");
    if (!c) return null;
    const n = parseInt((c.textContent || "").trim(), 10);
    return Number.isNaN(n) ? null : n;
  }, label);
}

const has = (arr, s) => arr.includes(s);
const lacks = (arr, s) => !arr.includes(s);

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  // One shared evidence bucket; each persona gets its own context + page.
  async function openPersona(key) {
    const ctx = await contextFor(browser, key);
    const page = await ctx.newPage();
    attachRecorders(page, bucket);
    await gotoApp(page, "/");
    const view = await readSidebar(page);
    return { ctx, page, view };
  }

  const ctxs = [];
  try {
    // ---------------- admin1 ----------------
    {
      const { ctx, page, view } = await openPersona("admin1");
      ctxs.push(ctx);
      const L = view.labels;
      const need = ["My Work", "People", "Departments", "Roles & access", "Workspace", "Portfolio", "Messages"];
      const present = need.every((x) => has(L, x));
      const noNotif = lacks(L, "Notifications");
      step(r, "admin1: items include My Work/People/Departments/Roles & access/Workspace/Portfolio/Messages",
        present ? "pass" : "fail", `labels=${JSON.stringify(L)} sections=${JSON.stringify(view.sections)}`);
      step(r, "admin1: NO Notifications item", noNotif ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      r.evidence.screenshots.push(await shot(page, "w1_sidebar_admin1"));
    }

    // ---------------- shareholder1 ----------------
    {
      const { ctx, page, view } = await openPersona("shareholder1");
      ctxs.push(ctx);
      const L = view.labels;
      // Board/oversight nav: Portfolio + Departments + Messages only. My Work (this
      // persona has no assigned tasks) and the duplicate "Projects" item (it pointed at
      // the same "/" as Portfolio) were both removed.
      const need = ["Portfolio", "Departments", "Messages"];
      const present = need.every((x) => has(L, x));
      const noMyWorkOrProjects = lacks(L, "My Work") && lacks(L, "Projects");
      const noAdmin = lacks(L, "Roles & access") && lacks(L, "People") && lacks(L, "Workspace");
      const noNotif = lacks(L, "Notifications");
      step(r, "shareholder1: Portfolio/Departments/Messages present",
        present ? "pass" : "fail", `labels=${JSON.stringify(L)} sections=${JSON.stringify(view.sections)}`);
      step(r, "shareholder1: NO My Work / NO Projects items", noMyWorkOrProjects ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "shareholder1: NO Roles/People/Workspace admin items", noAdmin ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "shareholder1: NO Notifications item", noNotif ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      r.evidence.screenshots.push(await shot(page, "w1_sidebar_shareholder1"));

      // ---- live count: Departments .count == asUser row count ----
      // (The "Projects" nav item no longer exists for this persona, so only the
      // Departments badge carries a live count now.)
      const uiDept = await readCount(page, "Departments");
      const sb = await asUser(byKey("shareholder1"));
      const { data: deptRows } = await sb.from("department").select("id");
      const dbDept = deptRows?.length ?? 0;
      // The badge is only rendered when count>0 (component uses `|| undefined`), so
      // for >0 we expect a numeric match; for 0 we expect the badge absent (null).
      const deptOk = dbDept > 0 ? uiDept === dbDept : uiDept === null;
      backend(r, {
        query: "shareholder1 (user-scoped) count(department) vs sidebar Departments .count",
        mode: "user-scoped",
        expected: `sidebar Departments count === ${dbDept} (live, not hardcoded)`,
        actual: `ui=${uiDept} db=${dbDept}`,
        pass: deptOk,
      });
      step(r, "shareholder1: sidebar Departments count is live (== role-scoped rows)", deptOk ? "pass" : "fail",
        `ui=${uiDept} db=${dbDept}`);
    }

    // ---------------- owner1 (Engineering boss) ----------------
    {
      const { ctx, page, view } = await openPersona("owner1");
      ctxs.push(ctx);
      const L = view.labels;
      const base = ["My Work", "Projects", "Departments", "Messages"];
      const manage = ["Overview", "My team", "Tasks", "Hand-offs"];
      const baseOk = base.every((x) => has(L, x));
      const manageOk = manage.every((x) => has(L, x));
      const noPortfolioAdmin =
        lacks(L, "Portfolio") && lacks(L, "People") && lacks(L, "Roles & access") && lacks(L, "Workspace");
      const noNotif = lacks(L, "Notifications");
      step(r, "owner1: base items My Work/Projects/Departments/Messages present",
        baseOk ? "pass" : "fail", `labels=${JSON.stringify(L)} sections=${JSON.stringify(view.sections)}`);
      step(r, "owner1: boss manage items Overview/My team/Tasks/Hand-offs present",
        manageOk ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "owner1: NO Portfolio/admin items", noPortfolioAdmin ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "owner1: NO Notifications item", noNotif ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      r.evidence.screenshots.push(await shot(page, "w1_sidebar_owner1"));
    }

    // ---------------- member1 (plain Engineering member) ----------------
    {
      const { ctx, page, view } = await openPersona("member1");
      ctxs.push(ctx);
      const L = view.labels;
      const base = ["My Work", "Projects", "Departments", "Messages"];
      const manage = ["Overview", "My team", "Tasks", "Hand-offs"];
      const baseOk = base.every((x) => has(L, x));
      const noManage = manage.every((x) => lacks(L, x));
      const noPortfolioAdmin =
        lacks(L, "Portfolio") && lacks(L, "People") && lacks(L, "Roles & access") && lacks(L, "Workspace");
      const noNotif = lacks(L, "Notifications");
      step(r, "member1: base items My Work/Projects/Departments/Messages present",
        baseOk ? "pass" : "fail", `labels=${JSON.stringify(L)} sections=${JSON.stringify(view.sections)}`);
      step(r, "member1: NO boss manage items (Overview/My team/Tasks/Hand-offs)",
        noManage ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "member1: NO Portfolio/admin items", noPortfolioAdmin ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      step(r, "member1: NO Notifications item", noNotif ? "pass" : "fail", `labels=${JSON.stringify(L)}`);
      r.evidence.screenshots.push(await shot(page, "w1_sidebar_member1"));

      // ---- live counts: member1 sidebar Projects/Departments .count == asUser rows ----
      const uiProj = await readCount(page, "Projects");
      const uiDept = await readCount(page, "Departments");
      const sb = await asUser(byKey("member1"));
      const { data: projRows } = await sb.from("project").select("id");
      const { data: deptRows } = await sb.from("department").select("id");
      const dbProj = projRows?.length ?? 0;
      const dbDept = deptRows?.length ?? 0;
      const projOk = dbProj > 0 ? uiProj === dbProj : uiProj === null;
      const deptOk = dbDept > 0 ? uiDept === dbDept : uiDept === null;
      backend(r, {
        query: "member1 (user-scoped) count(project) vs sidebar Projects .count",
        mode: "user-scoped",
        expected: `sidebar Projects count === ${dbProj} (live, role-scoped — not hardcoded 6)`,
        actual: `ui=${uiProj} db=${dbProj}`,
        pass: projOk,
      });
      step(r, "member1: sidebar Projects count is live (== role-scoped rows)", projOk ? "pass" : "fail",
        `ui=${uiProj} db=${dbProj}`);
      backend(r, {
        query: "member1 (user-scoped) count(department) vs sidebar Departments .count",
        mode: "user-scoped",
        expected: `sidebar Departments count === ${dbDept} (live, role-scoped — not hardcoded 12)`,
        actual: `ui=${uiDept} db=${dbDept}`,
        pass: deptOk,
      });
      step(r, "member1: sidebar Departments count is live (== role-scoped rows)", deptOk ? "pass" : "fail",
        `ui=${uiDept} db=${dbDept}`);
    }
  } catch (e) {
    const p = ctxs.length ? await ctxs[ctxs.length - 1].newPage().catch(() => null) : null;
    step(r, "unexpected error", "fail", e?.message, p ? await shot(p, "w1_sidebar_error") : undefined);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
  }

  return finish(r, bucket);
}
