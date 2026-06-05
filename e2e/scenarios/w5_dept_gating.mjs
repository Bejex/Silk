// W5 + mig-39 — Department gating across three personas.
//
// The Departments admin screen (app/(app)/departments/page.tsx) is role-driven:
//   - canCreateDept = admin OR shareholder         -> "New department" button
//   - canModify(dept) = admin OR shareholder OR is boss(dept)  -> Edit btn, Add-member
//     section, and per-row Remove (x) buttons
// RLS (migration 39) is the load-bearing enforcement:
//   - department insert/update/delete: admin OR shareholder (within org)
//   - department_member insert/update/delete: admin OR shareholder OR is_dept_boss(dept)
//   - members are read-only (no write predicate matches them)
//
// Three contexts, each proving the matching tier:
//   member1   (Eng plain member): UI fully read-only on Engineering; dm insert into
//             Engineering DENIED (positive control: service() shows no such row).
//   owner1    (Eng boss):  dm insert into Engineering ALLOWED (own dept) + cleaned up;
//             dm insert into Security DENIED (not boss there, not admin/shareholder);
//             UI: Eng detail shows Edit/Add, Security detail hides them.
//   shareholder1 (org governance): department insert ALLOWED (mig-39 widened to
//             shareholder) + cleaned up via service(); dm insert into a dept they
//             don't lead ALLOWED; UI: "New department" button PRESENT.
//
// PASS = every allow/deny lands exactly as the policy dictates AND the UI affordances
// match. A wrong allow (e.g. member1 can insert a membership) is a P1 RLS bug; a wrong
// deny (shareholder can't create a dept) is a P1 regression of mig-39.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { record } from "../lib/manifest.mjs";
import { deptId, profileId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w5_dept_gating", phase: 0, account: "member1" };

// Wait for the Departments admin list to hydrate past "Loading departments…" AND for
// useMe() to resolve. The page computes canCreateDept/canModify from useMe(); the sidebar
// renders the same hook's "Loading…" placeholder until it resolves, so we gate role-driven
// assertions on the user name no longer being "Loading…".
async function loadDepts(page) {
  await gotoApp(page, "/departments");
  await page.waitForSelector(".scr-departments .dadmin-list .dl-rows", { timeout: 20000 });
  await page
    .waitForFunction(
      () => !/Loading departments/.test(document.querySelector(".dl-rows")?.textContent || ""),
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page.waitForSelector(".dadmin-list .drow", { timeout: 20000 });
  // useMe() resolved: the sidebar user name is no longer the "Loading…" placeholder.
  await page
    .waitForFunction(
      () => {
        const nm = document.querySelector(".sidebar .user-menu .nm")?.textContent?.trim() || "";
        return nm.length > 0 && !/^Loading/.test(nm);
      },
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
}

// Click the master-list row whose name matches, then wait for the detail pane to show it.
async function selectDept(page, name) {
  await page.locator(".dadmin-list .drow", { hasText: name }).first().click();
  await page
    .waitForFunction(
      (nm) => (document.querySelector(".dadmin-detail .dd-head .nm")?.textContent || "").trim() === nm,
      name,
      { timeout: 15000 },
    )
    .catch(() => {});
}

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  const svc = service();
  const engId = deptId("Engineering");
  const secId = deptId("Security");
  const member2Id = profileId("member2@silk.test");
  const member1Id = profileId("member1@silk.test");
  // Ground-truth org id (RLS insert requires org_id = current_org_id()).
  const { data: orgRow } = await svc.from("department").select("org_id").limit(1).maybeSingle();
  const orgId = orgRow?.org_id;

  // Track rows we must clean up regardless of where the run aborts.
  let createdDeptId = null;
  let createdDmIds = [];

  const memberCtx = await contextFor(browser, "member1");
  const memberPage = await memberCtx.newPage();
  attachRecorders(memberPage, bucket);

  try {
    step(r, "ground-truth org id resolved", orgId ? "pass" : "fail", `org=${orgId ?? "none"}`);

    // ============================================================
    // PERSONA 1 — member1 (Engineering plain member): read-only UI
    // ============================================================
    await loadDepts(memberPage);
    await selectDept(memberPage, "Engineering");

    const m_newBtn = await memberPage.locator(".topbar.scr-departments .btn-primary").count();
    step(r, "member1: NO 'New department' button", m_newBtn === 0 ? "pass" : "fail",
      `new-dept buttons=${m_newBtn} (expected 0)`);

    const m_editBtn = await memberPage.locator(".dadmin-detail .dd-head .acts .btn-secondary").count();
    step(r, "member1: NO Edit button on Engineering", m_editBtn === 0 ? "pass" : "fail",
      `edit buttons=${m_editBtn} (expected 0)`);

    const m_addMem = await memberPage.locator(".dadmin-detail .addmem").count();
    step(r, "member1: NO Add-member control", m_addMem === 0 ? "pass" : "fail",
      `addmem sections=${m_addMem} (expected 0)`);

    const m_rm = await memberPage.locator(".dadmin-detail .mtable .mt-row .mt-rm").count();
    // Positive control: the members table itself DID render rows for member1 (read works).
    const m_rows = await memberPage.locator(".dadmin-detail .mtable .mt-row").count();
    step(r, "member1: members table renders (read RLS works)", m_rows > 0 ? "pass" : "fail",
      `member rows=${m_rows}`);
    step(r, "member1: NO remove (x) buttons", m_rm === 0 ? "pass" : "fail",
      `remove buttons=${m_rm} (expected 0)`);
    r.evidence.screenshots.push(await shot(memberPage, "w5_member1_engineering"));

    // BACKEND negative — member1 inserts a department_member into Engineering -> DENIED.
    const memberSb = await asUser(byKey("member1"));
    const { data: mIns, error: mErr } = await memberSb
      .from("department_member")
      .insert({ org_id: orgId, department_id: engId, profile_id: member2Id, dept_role: "member" })
      .select("id");
    // If somehow allowed, record it immediately so cleanup can remove the leak.
    if (!mErr && (mIns ?? []).length) {
      mIns.forEach((row) => {
        createdDmIds.push(row.id);
        record("department_member", row.id, { tag: "LEAK member1 eng dm" });
      });
    }
    const mDenied = !!mErr || (mIns ?? []).length === 0;
    backend(r, {
      query: `member1 INSERT department_member (Engineering, member2) — RLS dm_ins`,
      mode: "user-scoped",
      expected: "DENIED (not admin/shareholder, not Eng boss)",
      actual: mErr ? `error: ${mErr.message}` : `rows inserted=${(mIns ?? []).length}`,
      pass: mDenied,
    });
    step(r, "member1 dm insert into Engineering denied", mDenied ? "pass" : "fail",
      mErr ? mErr.message : `rows=${(mIns ?? []).length}`);

    // Positive control: service() confirms NO such membership exists.
    const { data: mGhost } = await svc
      .from("department_member")
      .select("id")
      .eq("department_id", engId)
      .eq("profile_id", member2Id);
    backend(r, {
      query: `service() department_member (Engineering, member2) after member1's denied insert`,
      mode: "service-role",
      expected: "0 rows (insert never landed)",
      actual: `rows=${(mGhost ?? []).length}`,
      pass: (mGhost ?? []).length === 0,
    });

    await memberCtx.close();

    // ============================================================
    // PERSONA 2 — owner1 (Engineering boss)
    // ============================================================
    const ownerCtx = await contextFor(browser, "owner1");
    const ownerPage = await ownerCtx.newPage();
    attachRecorders(ownerPage, bucket);

    const ownerSb = await asUser(byKey("owner1"));

    // BACKEND (load-bearing) — owner1 inserts a dm into Engineering (own dept) -> ALLOWED.
    // Use a profile not already in Engineering (member2 is Security-only) so the unique
    // (department_id, profile_id) constraint can't mask an RLS decision.
    const { data: oEngIns, error: oEngErr } = await ownerSb
      .from("department_member")
      .insert({ org_id: orgId, department_id: engId, profile_id: member2Id, dept_role: "member" })
      .select("id, department_id, profile_id, dept_role")
      .maybeSingle();
    const oEngAllowed = !oEngErr && !!oEngIns?.id;
    if (oEngIns?.id) {
      createdDmIds.push(oEngIns.id);
      record("department_member", oEngIns.id, { tag: "owner1 eng dm" });
      created(r, "department_member", oEngIns.id, "owner1 eng dm");
    }
    backend(r, {
      query: `owner1 INSERT department_member (Engineering, member2) — RLS dm_ins`,
      mode: "user-scoped",
      expected: "ALLOWED (owner1 is_dept_boss(Engineering))",
      actual: oEngErr ? `error: ${oEngErr.message}` : `inserted id=${oEngIns?.id} role=${oEngIns?.dept_role}`,
      pass: oEngAllowed,
    });
    step(r, "owner1 dm insert into Engineering allowed", oEngAllowed ? "pass" : "fail",
      oEngErr ? oEngErr.message : `id=${oEngIns?.id}`);

    // Clean up the Engineering dm row immediately (owner1 can delete its own dept's members).
    if (oEngIns?.id) {
      const { error: delErr } = await ownerSb.from("department_member").delete().eq("id", oEngIns.id);
      const cleaned = !delErr &&
        (await svc.from("department_member").select("id").eq("id", oEngIns.id).maybeSingle()).data == null;
      step(r, "owner1 cleans up its Engineering dm row", cleaned ? "pass" : "fail",
        delErr ? delErr.message : "row removed");
      if (cleaned) createdDmIds = createdDmIds.filter((id) => id !== oEngIns.id);
    }

    // BACKEND negative — owner1 inserts a dm into Security (not boss there) -> DENIED.
    const { data: oSecIns, error: oSecErr } = await ownerSb
      .from("department_member")
      .insert({ org_id: orgId, department_id: secId, profile_id: member1Id, dept_role: "member" })
      .select("id");
    if (!oSecErr && (oSecIns ?? []).length) {
      oSecIns.forEach((row) => {
        createdDmIds.push(row.id);
        record("department_member", row.id, { tag: "LEAK owner1 sec dm" });
      });
    }
    const oSecDenied = !!oSecErr || (oSecIns ?? []).length === 0;
    backend(r, {
      query: `owner1 INSERT department_member (Security, member1) — RLS dm_ins`,
      mode: "user-scoped",
      expected: "DENIED (owner1 not boss of Security, not admin/shareholder)",
      actual: oSecErr ? `error: ${oSecErr.message}` : `rows inserted=${(oSecIns ?? []).length}`,
      pass: oSecDenied,
    });
    step(r, "owner1 dm insert into Security denied", oSecDenied ? "pass" : "fail",
      oSecErr ? oSecErr.message : `rows=${(oSecIns ?? []).length}`);

    // Positive control: service() confirms no leaked Security membership for member1.
    const { data: oSecGhost } = await svc
      .from("department_member")
      .select("id")
      .eq("department_id", secId)
      .eq("profile_id", member1Id);
    backend(r, {
      query: `service() department_member (Security, member1) after owner1's denied insert`,
      mode: "service-role",
      expected: "0 rows",
      actual: `rows=${(oSecGhost ?? []).length}`,
      pass: (oSecGhost ?? []).length === 0,
    });

    // UI — owner1 sees Edit/Add on Engineering (its own dept).
    await loadDepts(ownerPage);
    await selectDept(ownerPage, "Engineering");
    const o_engEdit = await ownerPage.locator(".dadmin-detail .dd-head .acts .btn-secondary").count();
    const o_engAdd = await ownerPage.locator(".dadmin-detail .addmem").count();
    step(r, "owner1: Edit PRESENT on Engineering", o_engEdit === 1 ? "pass" : "fail",
      `edit buttons=${o_engEdit}`);
    step(r, "owner1: Add-member PRESENT on Engineering", o_engAdd === 1 ? "pass" : "fail",
      `addmem sections=${o_engAdd}`);
    r.evidence.screenshots.push(await shot(ownerPage, "w5_owner1_engineering"));

    // UI — owner1 sees NO Edit/Add on Security (not its dept).
    await selectDept(ownerPage, "Security");
    const o_secEdit = await ownerPage.locator(".dadmin-detail .dd-head .acts .btn-secondary").count();
    const o_secAdd = await ownerPage.locator(".dadmin-detail .addmem").count();
    const o_secRm = await ownerPage.locator(".dadmin-detail .mtable .mt-row .mt-rm").count();
    step(r, "owner1: Edit ABSENT on Security", o_secEdit === 0 ? "pass" : "fail",
      `edit buttons=${o_secEdit} (expected 0)`);
    step(r, "owner1: Add-member ABSENT on Security", o_secAdd === 0 ? "pass" : "fail",
      `addmem sections=${o_secAdd} (expected 0)`);
    step(r, "owner1: remove (x) buttons ABSENT on Security", o_secRm === 0 ? "pass" : "fail",
      `remove buttons=${o_secRm} (expected 0)`);
    r.evidence.screenshots.push(await shot(ownerPage, "w5_owner1_security"));

    // owner1 should NOT see the "New department" button (only admin/shareholder).
    const o_newBtn = await ownerPage.locator(".topbar.scr-departments .btn-primary").count();
    step(r, "owner1: NO 'New department' button (boss, not admin/shareholder)", o_newBtn === 0 ? "pass" : "fail",
      `new-dept buttons=${o_newBtn} (expected 0)`);

    await ownerCtx.close();

    // ============================================================
    // PERSONA 3 — shareholder1 (org governance, mig-39 widened)
    // ============================================================
    const shCtx = await contextFor(browser, "shareholder1");
    const shPage = await shCtx.newPage();
    attachRecorders(shPage, bucket);

    const shSb = await asUser(byKey("shareholder1"));
    // Timestamp suffix keeps each run-attempt's name unique (unique index is org+lower(name)),
    // so a prior crashed attempt under the same runId can't collide.
    const newDeptName = tag(`${Date.now()} dept`);

    // BACKEND — shareholder1 inserts a department -> ALLOWED (mig-39).
    const { data: shDept, error: shDeptErr } = await shSb
      .from("department")
      .insert({ org_id: orgId, name: newDeptName, color: "#888", icon: "building-2" })
      .select("id, name")
      .maybeSingle();
    const shDeptAllowed = !shDeptErr && !!shDept?.id;
    if (shDept?.id) {
      createdDeptId = shDept.id;
      record("department", shDept.id, { name: newDeptName });
      created(r, "department", shDept.id, newDeptName);
    }
    backend(r, {
      query: `shareholder1 INSERT department '${newDeptName}' — RLS department_ins (mig-39)`,
      mode: "user-scoped",
      expected: "ALLOWED (mig-39 widened insert to admin OR shareholder)",
      actual: shDeptErr ? `error: ${shDeptErr.message}` : `inserted id=${shDept?.id}`,
      pass: shDeptAllowed,
    });
    step(r, "shareholder1 department insert allowed (mig-39)", shDeptAllowed ? "pass" : "fail",
      shDeptErr ? shDeptErr.message : `id=${shDept?.id}`);

    // BACKEND — shareholder1 inserts a dm into a dept they don't lead -> ALLOWED.
    // Use Engineering (shareholder1 has no dept membership at all) + member2 as the target.
    let shDmId = null;
    if (shDeptAllowed) {
      const { data: shDmIns, error: shDmErr } = await shSb
        .from("department_member")
        .insert({ org_id: orgId, department_id: engId, profile_id: member2Id, dept_role: "member" })
        .select("id, department_id, profile_id")
        .maybeSingle();
      const shDmAllowed = !shDmErr && !!shDmIns?.id;
      if (shDmIns?.id) {
        shDmId = shDmIns.id;
        createdDmIds.push(shDmIns.id);
        record("department_member", shDmIns.id, { tag: "shareholder1 eng dm" });
        created(r, "department_member", shDmIns.id, "shareholder1 eng dm");
      }
      backend(r, {
        query: `shareholder1 INSERT department_member (Engineering, member2) — dept they don't lead`,
        mode: "user-scoped",
        expected: "ALLOWED (is_admin_or_shareholder() short-circuits is_dept_boss)",
        actual: shDmErr ? `error: ${shDmErr.message}` : `inserted id=${shDmIns?.id}`,
        pass: shDmAllowed,
      });
      step(r, "shareholder1 dm insert into non-led dept allowed", shDmAllowed ? "pass" : "fail",
        shDmErr ? shDmErr.message : `id=${shDmIns?.id}`);

      // Clean up that dm row (shareholder1 can delete it too).
      if (shDmIns?.id) {
        const { error: shDmDelErr } = await shSb.from("department_member").delete().eq("id", shDmIns.id);
        const gone = !shDmDelErr &&
          (await svc.from("department_member").select("id").eq("id", shDmIns.id).maybeSingle()).data == null;
        step(r, "shareholder1 cleans up its dm row", gone ? "pass" : "fail",
          shDmDelErr ? shDmDelErr.message : "row removed");
        if (gone) createdDmIds = createdDmIds.filter((id) => id !== shDmIns.id);
      }
    } else {
      step(r, "shareholder1 dm insert (skipped — dept create failed)", "fail", "no org-scoped dept to use");
    }

    // UI — shareholder1 sees the "New department" button.
    await loadDepts(shPage);
    const sh_newBtn = await shPage.locator(".topbar.scr-departments .btn-primary").count();
    step(r, "shareholder1: 'New department' button PRESENT", sh_newBtn === 1 ? "pass" : "fail",
      `new-dept buttons=${sh_newBtn} (expected 1)`);
    r.evidence.screenshots.push(await shot(shPage, "w5_shareholder1_departments"));

    await shCtx.close();
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message,
      await shot(memberPage, "w5_dept_gating_error").catch(() => undefined));
  } finally {
    // Cleanup — delete any rows we created (a row we created this run is ours to remove).
    // dm rows first, then the department.
    for (const id of createdDmIds) {
      try { await svc.from("department_member").delete().eq("id", id); } catch {}
    }
    if (createdDeptId) {
      try { await svc.from("department").delete().eq("id", createdDeptId); } catch {}
      const { data: stillThere } = await svc.from("department").select("id").eq("id", createdDeptId).maybeSingle();
      step(r, "cleanup: created department deleted", stillThere ? "fail" : "pass",
        stillThere ? "department still present!" : `deleted ${createdDeptId}`);
    }
    try { await memberCtx.close(); } catch {}
  }
  return finish(r, bucket);
}
