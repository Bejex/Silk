// Reference scenario — the template every other scenario follows.
// Demonstrates: authenticated context reuse, UI assertions, a service-role (ground-truth) backend
// assertion, a user-scoped (RLS) backend assertion, screenshot + error capture, structured result.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "smoke_portfolio", phase: 2, account: "shareholder1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    await gotoApp(page, "/");
    await page.waitForSelector(".scr-portfolio .topbar .title", { timeout: 20000 });
    const title = (await page.locator(".scr-portfolio .topbar .title").first().textContent())?.trim();
    step(r, "portfolio loads", title === "Portfolio" ? "pass" : "fail", `title=${title}`);

    // Wait for TanStack Query to populate the grid (it shows "Loading projects…" first).
    await page.waitForSelector(".pgrid .pcard, .pgrid .n", { timeout: 20000 });
    await page.waitForFunction(() => !/Loading projects/.test(document.querySelector(".pgrid")?.textContent || ""), null, { timeout: 20000 }).catch(() => {});
    const cardCount = await page.locator(".pcard").count();
    step(r, "project cards render", cardCount > 0 ? "pass" : "fail", `cards=${cardCount}`);

    // The shareholder sees the lighter board/oversight portfolio: 3 stat cards
    // (Active projects / Project health / Overdue). The operational "Gates awaiting
    // approval" stat is intentionally dropped for this persona.
    const statCount = await page.locator(".stat-row .scard").count();
    step(r, "stat cards render", statCount >= 3 ? "pass" : "fail", `stat cards=${statCount}`);

    r.evidence.screenshots.push(await shot(page, "smoke_portfolio"));

    // Backend (ground truth): how many projects exist at all.
    const { data: projAll } = await service().from("project").select("id");
    // Backend (RLS): a shareholder should see every project.
    const sb = await asUser(byKey(meta.account));
    const { data: projU } = await sb.from("project").select("id");
    backend(r, {
      query: "select count(*) project — shareholder1 (user) vs service",
      mode: "user-scoped",
      expected: `shareholder sees all ${projAll?.length ?? 0}`,
      actual: `${projU?.length ?? 0}`,
      pass: (projU?.length ?? 0) === (projAll?.length ?? 0) && (projAll?.length ?? 0) > 0,
    });

    // UI ↔ data consistency: rendered cards == projects visible to this user.
    step(r, "UI card count == visible projects", cardCount === (projU?.length ?? 0) ? "pass" : "fail",
      `ui=${cardCount} db=${projU?.length ?? 0}`);
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "smoke_portfolio_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
