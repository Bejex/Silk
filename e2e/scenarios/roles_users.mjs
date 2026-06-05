// Admin screens smoke: /roles and /users render their main content as admin1, and
// the People directory lists the org's profiles (UI row count == service-role profile count).
// Read-only smoke — no rows created, no seeded data mutated.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { ids } from "../lib/ids.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "roles_users", phase: 0, account: "admin1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    const orgId = ids().org;

    /* -------------------------------- /roles -------------------------------- */
    await gotoApp(page, "/roles");
    await page.waitForSelector(".scr-roles .topbar h2", { timeout: 20000 });
    const rolesH2 = (await page.locator(".scr-roles .topbar h2").first().textContent())?.trim();
    step(r, "roles page topbar heading", rolesH2 === "Roles & access" ? "pass" : "fail",
      `h2=${rolesH2}`);

    // Main content: the lede + the role cards (org + dept = 6 cards) + policy toggles.
    await page.waitForSelector(".scr-roles .rlede h1", { timeout: 20000 });
    const lede = (await page.locator(".scr-roles .rlede h1").first().textContent())?.trim();
    step(r, "roles lede renders", /How access works/i.test(lede ?? "") ? "pass" : "fail",
      `lede=${lede}`);

    const roleCards = await page.locator(".scr-roles .rolecard").count();
    step(r, "role cards render", roleCards === 6 ? "pass" : "fail",
      `rolecards=${roleCards} (expect 6: 3 org + 3 dept)`);

    const policies = await page.locator(".scr-roles .policy").count();
    step(r, "org policy toggles render", policies === 4 ? "pass" : "fail",
      `policies=${policies} (expect 4)`);

    r.evidence.screenshots.push(await shot(page, "roles_users_roles"));

    /* -------------------------------- /users -------------------------------- */
    await gotoApp(page, "/users");
    await page.waitForSelector(".topbar.scr-users", { timeout: 20000 });
    const peopleHeading = (await page.locator(".topbar.scr-users span").first().textContent())?.trim();
    step(r, "people page heading", peopleHeading === "People" ? "pass" : "fail",
      `heading=${peopleHeading}`);

    // Wait for the directory to hydrate (shows "Loading users…" until profiles arrive).
    await page.waitForSelector(".utable .ut-row", { timeout: 20000 });
    await page.waitForFunction(
      () => !/Loading users/.test(document.querySelector(".adm-pane")?.textContent || ""),
      null, { timeout: 20000 }).catch(() => {});
    const rowCount = await page.locator(".utable .ut-row").count();
    step(r, "user directory rows render", rowCount > 0 ? "pass" : "fail", `rows=${rowCount}`);

    // The Users sub-tab badge (.adm-tab .n) should echo the same count.
    const tabBadge = (await page.locator(".adm-tabs .adm-tab .n").first().textContent())?.trim();
    step(r, "users tab badge matches row count", tabBadge === String(rowCount) ? "pass" : "fail",
      `badge=${tabBadge} rows=${rowCount}`);

    r.evidence.screenshots.push(await shot(page, "roles_users_people"));

    /* ------------------------------- backend -------------------------------- */
    // Ground truth: how many profiles exist for this org (service-role bypasses RLS).
    const { data: svcProfiles } = await service()
      .from("profile").select("id").eq("org_id", orgId);
    const svcCount = svcProfiles?.length ?? 0;

    // RLS-correct: admin1 should see every profile in their org via useProfiles' query.
    const sb = await asUser(byKey(meta.account));
    const { data: usrProfiles } = await sb.from("profile").select("id");
    const usrCount = usrProfiles?.length ?? 0;

    backend(r, {
      query: "select count(*) profile — admin1 (user, RLS) vs service (org-scoped)",
      mode: "user-scoped",
      expected: `admin sees all org profiles (${svcCount})`,
      actual: `${usrCount}`,
      pass: usrCount === svcCount && svcCount > 0,
    });

    // UI <-> data consistency: rendered directory rows == profiles the admin can see.
    step(r, "UI row count == visible profiles", rowCount === usrCount ? "pass" : "fail",
      `ui=${rowCount} db=${usrCount}`);
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "roles_users_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
