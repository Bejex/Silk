// Department Manager Dashboard as owner1 (Engineering owner).
// Navigates to /departments/<EngineeringId>/manage, asserts the overview renders
// (dept name "Engineering" + the five stat cards + team workload panel), then
// confirms via service() (ground truth) that Engineering's department_member rows
// include owner1/pm1/member1, and via asUser(owner1) that RLS lets the owner read them.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { byKey } from "../fixtures/accounts.mjs";
import { deptId, profileId } from "../lib/ids.mjs";

export const meta = { name: "departments_manage", phase: 3, account: "owner1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const engId = deptId("Engineering");

  try {
    await gotoApp(page, "/departments/" + engId + "/manage");

    // Route exists (not a 404). The manager screen root class confirms the page mounted.
    const mounted = await page
      .waitForSelector(".scr-manager", { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    step(r, "manage route mounts (.scr-manager)", mounted ? "pass" : "fail",
      mounted ? "scr-manager present" : "no .scr-manager — possible 404/route missing");

    if (!mounted) {
      r.evidence.screenshots.push(await shot(page, "departments_manage_no_mount"));
      // Surface whether the route 404'd so the orchestrator can mark blocked vs fail.
      const bodyText = (await page.locator("body").textContent().catch(() => "")) || "";
      step(r, "route 404 check", /404|not found|page could not be found/i.test(bodyText) ? "fail" : "fail",
        bodyText.slice(0, 200));
      return finish(r, bucket);
    }

    // Department name renders in the manager header.
    await page.waitForSelector(".mgr-head .mgr-dept .nm", { timeout: 20000 });
    await page.waitForFunction(
      () => (document.querySelector(".mgr-head .mgr-dept .nm")?.textContent || "").trim() !== "Department",
      null,
      { timeout: 20000 }
    ).catch(() => {});
    const deptName = (await page.locator(".mgr-head .mgr-dept .nm").first().textContent())?.trim();
    step(r, "department name = Engineering", deptName === "Engineering" ? "pass" : "fail",
      `name=${deptName}`);

    // "Manager view" tag block renders.
    const tag = (await page.locator(".mgr-head .mgr-tag").first().textContent().catch(() => ""))?.trim();
    step(r, "manager-view tag renders", tag === "Manager view" ? "pass" : "fail", `tag=${tag}`);

    // Stat row: the prototype ships exactly 5 stat cards (open / in progress / blocked / completed / approvals).
    const statCount = await page.locator(".stat-row .scard").count();
    step(r, "stat cards render", statCount === 5 ? "pass" : "fail", `stat cards=${statCount}`);

    // Team workload panel exists and, once loaded, lists members (not the loading placeholder).
    await page.waitForSelector("#team", { timeout: 20000 });
    await page.waitForFunction(
      () => !/Loading team/.test(document.querySelector("#team")?.textContent || ""),
      null,
      { timeout: 20000 }
    ).catch(() => {});
    const memberRows = await page.locator("#team .mrow").count();
    step(r, "team workload rows render", memberRows > 0 ? "pass" : "fail", `mrow=${memberRows}`);

    // "All department tasks" table panel exists (table chrome rendered).
    const ttableExists = await page.locator("#ttable").count();
    step(r, "department tasks table renders", ttableExists > 0 ? "pass" : "fail", `#ttable=${ttableExists}`);

    // "Needs attention" panel exists.
    const attentionExists = await page.locator("#attention").count();
    step(r, "needs-attention panel renders", attentionExists > 0 ? "pass" : "fail", `#attention=${attentionExists}`);

    r.evidence.screenshots.push(await shot(page, "departments_manage"));

    // ---- Backend (ground truth): Engineering department_member set includes owner1/pm1/member1. ----
    const want = {
      "owner1@silk.test": "owner",
      "pm1@silk.test": "pm",
      "member1@silk.test": "member",
    };
    const wantIds = Object.keys(want).map((e) => profileId(e));
    const { data: dmAll, error: dmErr } = await service()
      .from("department_member")
      .select("profile_id, dept_role")
      .eq("department_id", engId);
    const dmRows = dmAll ?? [];
    const byProfile = new Map(dmRows.map((m) => [m.profile_id, m.dept_role]));
    const allPresent = wantIds.every((id) => byProfile.has(id));
    const rolesMatch = Object.entries(want).every(([email, role]) => byProfile.get(profileId(email)) === role);
    backend(r, {
      query: "service: department_member for Engineering includes owner1/pm1/member1 with expected dept_roles",
      mode: "service-role",
      expected: "owner1=owner, pm1=pm, member1=member all present",
      actual: dmErr
        ? `error: ${dmErr.message}`
        : `rows=${dmRows.length} owner1=${byProfile.get(profileId("owner1@silk.test"))} pm1=${byProfile.get(profileId("pm1@silk.test"))} member1=${byProfile.get(profileId("member1@silk.test"))}`,
      pass: allPresent && rolesMatch,
    });

    // ---- Backend (RLS oracle): owner1 (Eng owner) can read Engineering's member rows. ----
    const sb = await asUser(byKey(meta.account));
    const { data: dmUser } = await sb
      .from("department_member")
      .select("profile_id, dept_role")
      .eq("department_id", engId);
    const userIds = new Set((dmUser ?? []).map((m) => m.profile_id));
    const userSeesAll = wantIds.every((id) => userIds.has(id));
    backend(r, {
      query: "user-scoped (owner1): department_member for Engineering visible under RLS",
      mode: "user-scoped",
      expected: `owner1 sees all ${dmRows.length} member rows incl. owner1/pm1/member1`,
      actual: `visible=${dmUser?.length ?? 0} sawTargets=${userSeesAll}`,
      pass: userSeesAll && (dmUser?.length ?? 0) === dmRows.length,
    });

    // UI <-> data consistency: rendered team rows == service-role member count (profiles resolved).
    step(r, "UI team rows == dept members", memberRows === dmRows.length ? "pass" : "fail",
      `ui=${memberRows} db=${dmRows.length}`);
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "departments_manage_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
