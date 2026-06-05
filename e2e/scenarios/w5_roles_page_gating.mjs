// W5 / #12 — Roles & access page is ADMIN-ONLY, validated across three personas.
//
// app/(app)/roles/page.tsx gates the whole body on `me.profile.org_role === "admin"`:
//   isAdmin === true  -> renders the two permission matrices (.pmatrix with .pm-row rows)
//                        and the org-policy switches; NO denied block.
//   isAdmin === false -> renders the denied empty state (.empty .et "Admin access required");
//                        NO matrices at all.
//
// (1) admin1       -> matrices render, denied block ABSENT.
// (2) member1      -> denied state shown, matrices ABSENT.
// (3) shareholder1 -> SAME denied state. Shareholders are NOT admins, so the page must deny
//                     them. This is the easy-to-get-wrong cell (oversight role != admin role).
//
// Backend oracle: this page is a read-only reference (no writes), so there is no row to assert.
// Instead we use service() ground truth to confirm each persona's org_role in `profile` — i.e.
// that the gating decision matches the real role (admin sees it; the two non-admins are denied
// precisely because their org_role is not 'admin'). A non-admin seeing the matrix is a bug.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { service } from "../lib/db.mjs";
import { profileId } from "../lib/ids.mjs";

export const meta = { name: "w5_roles_page_gating", phase: 4, account: "admin1" };

const DENIED_TEXT = "Admin access required";

// The Roles page gates on the useMe() query (org_role). useMe is shared with the sidebar, whose
// user block reads "Loading…" until that query resolves, then shows the real name. So the gating
// decision is only FINAL once .user-menu .nm leaves "Loading…". Waiting on the page body alone is
// a trap: the component first paints the denied empty state (me undefined -> isAdmin false), then
// re-renders to the matrices when useMe lands — so an admin transiently shows "Admin access
// required". We must wait for me-loaded before reading the gate.
async function waitMeLoaded(page) {
  await page.waitForSelector(".scr-roles .topbar", { timeout: 20000 });
  await page.waitForSelector(".sidebar .user-menu .nm", { timeout: 20000 });
  await page.waitForFunction(
    () => {
      const nm = document.querySelector(".sidebar .user-menu .nm")?.textContent || "";
      return nm.trim() !== "" && !/Loading/i.test(nm);
    },
    null,
    { timeout: 20000 },
  );
  // Now the gate is settled to exactly one of: matrices (admin) | denied empty (non-admin).
  await page.waitForSelector(".scr-roles .pmatrix, .scr-roles .empty .et", { timeout: 20000 });
}

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  // --- Backend ground truth: confirm org_role for each persona (the gating input). ---
  const { data: profs } = await service()
    .from("profile")
    .select("id, email, org_role")
    .in("id", [
      profileId("admin1@silk.test"),
      profileId("member1@silk.test"),
      profileId("shareholder1@silk.test"),
    ]);
  const roleOf = (email) => profs?.find((p) => p.email === email)?.org_role;
  const adminRole = roleOf("admin1@silk.test");
  const memberRole = roleOf("member1@silk.test");
  const shareholderRole = roleOf("shareholder1@silk.test");
  backend(r, {
    query: "select org_role from profile for admin1 / member1 / shareholder1 (gating input)",
    mode: "service-role",
    expected: "admin1=admin, member1=member, shareholder1=shareholder (only admin1 is admin)",
    actual: `admin1=${adminRole} member1=${memberRole} shareholder1=${shareholderRole}`,
    pass: adminRole === "admin" && memberRole !== "admin" && shareholderRole !== "admin",
  });

  // === (1) admin1 — matrices render, NO denied block. ===
  const adminCtx = await contextFor(browser, "admin1");
  const adminPage = await adminCtx.newPage();
  attachRecorders(adminPage, bucket);
  try {
    await gotoApp(adminPage, "/roles");
    await waitMeLoaded(adminPage);

    const deniedCount = await adminPage.locator(".scr-roles .empty .et", { hasText: DENIED_TEXT }).count();
    const matrixCount = await adminPage.locator(".scr-roles .pmatrix").count();
    const rowCount = await adminPage.locator(".scr-roles .pmatrix .pm-row").count();
    // The org matrix has 9 rows and the dept matrix 8 (17 total) — assert both matrices + rows.
    step(r, "admin1: both permission matrices render", matrixCount === 2 ? "pass" : "fail",
      `.pmatrix count=${matrixCount} (expected 2)`);
    step(r, "admin1: matrix rows present", rowCount >= 10 ? "pass" : "fail",
      `.pm-row count=${rowCount}`);
    step(r, "admin1: NO 'Admin access required' denied block", deniedCount === 0 ? "pass" : "fail",
      `denied blocks=${deniedCount}`);
    r.evidence.screenshots.push(await shot(adminPage, "w5_roles_admin1_matrix"));
  } catch (e) {
    step(r, "admin1: unexpected error", "fail", e?.message, await shot(adminPage, "w5_roles_admin1_error"));
  } finally {
    await adminCtx.close();
  }

  // === (2) member1 — denied state shown, matrices ABSENT. ===
  const memberCtx = await contextFor(browser, "member1");
  const memberPage = await memberCtx.newPage();
  attachRecorders(memberPage, bucket);
  try {
    await gotoApp(memberPage, "/roles");
    await waitMeLoaded(memberPage);

    const deniedText = (await memberPage.locator(".scr-roles .empty .et").first().textContent())?.trim();
    const deniedShown = deniedText === DENIED_TEXT;
    const matrixCount = await memberPage.locator(".scr-roles .pmatrix").count();
    step(r, "member1: 'Admin access required' denied state shown", deniedShown ? "pass" : "fail",
      `.empty .et="${deniedText}"`);
    // A non-admin seeing the matrix is the bug this scenario guards against.
    step(r, "member1: permission matrices ABSENT", matrixCount === 0 ? "pass" : "fail",
      `.pmatrix count=${matrixCount} (expected 0)`);
    r.evidence.screenshots.push(await shot(memberPage, "w5_roles_member1_denied"));
  } catch (e) {
    step(r, "member1: unexpected error", "fail", e?.message, await shot(memberPage, "w5_roles_member1_error"));
  } finally {
    await memberCtx.close();
  }

  // === (3) shareholder1 — SAME denied state (shareholder != admin). The tricky cell. ===
  const shCtx = await contextFor(browser, "shareholder1");
  const shPage = await shCtx.newPage();
  attachRecorders(shPage, bucket);
  try {
    await gotoApp(shPage, "/roles");
    await waitMeLoaded(shPage);

    const deniedText = (await shPage.locator(".scr-roles .empty .et").first().textContent())?.trim();
    const deniedShown = deniedText === DENIED_TEXT;
    const matrixCount = await shPage.locator(".scr-roles .pmatrix").count();
    step(r, "shareholder1: 'Admin access required' denied state shown (shareholder is NOT admin)",
      deniedShown ? "pass" : "fail", `.empty .et="${deniedText}"`);
    step(r, "shareholder1: permission matrices ABSENT", matrixCount === 0 ? "pass" : "fail",
      `.pmatrix count=${matrixCount} (expected 0)`);
    r.evidence.screenshots.push(await shot(shPage, "w5_roles_shareholder1_denied"));
  } catch (e) {
    step(r, "shareholder1: unexpected error", "fail", e?.message, await shot(shPage, "w5_roles_shareholder1_error"));
  } finally {
    await shCtx.close();
  }

  return finish(r, bucket);
}
