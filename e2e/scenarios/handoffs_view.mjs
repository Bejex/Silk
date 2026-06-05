// handoffs_view — Hand-off Inbox as owner2 (Security boss).
// Navigate to /handoffs; assert the "Waiting on us" list renders the incoming hand-offs for
// Security (seeded pending approvals). Click an item and assert the detail panel (.det-actions
// with Approve / Request changes / Reject) is visible for an approval whose target dept is
// Security — owner2 is the target boss so it's actionable. We do NOT approve/reject here.
// Backend: service() selects handoffs where to_department_id = Security (ground truth, non-empty);
// owner2 (RLS) sees the same set; the rendered row count is consistent with that.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { byKey } from "../fixtures/accounts.mjs";
import { DEPT_SECURITY } from "../lib/env.mjs";

export const meta = { name: "handoffs_view", phase: 2, account: "owner2" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    // ---- inbox loads ----
    await gotoApp(page, "/handoffs");
    await page.waitForSelector(".scr-handoff .hi-tabs", { timeout: 20000 });
    // W6b: the title now lives in a Portfolio breadcrumb (replaced the old .mgr-head header).
    const title = (await page.locator(".scr-handoff .crumbs").first().textContent())?.trim();
    step(r, "hand-off inbox loads (breadcrumb)", /Hand-off Inbox/.test(title || "") ? "pass" : "fail", `crumbs="${title}"`);
    const portfolioCrumb = await page.locator('.scr-handoff .crumbs a[href="/"]').count();
    step(r, "Portfolio back-breadcrumb present (W6b)", portfolioCrumb > 0 ? "pass" : "fail", `portfolio links=${portfolioCrumb}`);

    // List hydrates then loads via TanStack Query (shows "Loading requests…" first).
    await page
      .waitForFunction(
        () => !/Loading requests/.test(document.querySelector(".hi-rows")?.textContent || ""),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    // Default tab is "Waiting on us" (incoming) — wait for at least one row to render.
    await page.waitForSelector(".scr-handoff .hi-rows .hreq", { timeout: 20000 });

    // ---- backend ground truth: handoffs targeting Security ----
    const { data: secAll, error: secErr } = await service()
      .from("handoff")
      .select("id, title, status, kind, to_department_id")
      .eq("to_department_id", DEPT_SECURITY);
    const secRows = secAll ?? [];
    const secPending = secRows.filter((h) => h.status === "pending");
    backend(r, {
      query: "select handoff where to_department_id = Security (d005)",
      mode: "service-role",
      expected: "non-empty (>=1) incoming hand-offs for Security",
      actual: `count=${secRows.length} pending=${secPending.length}${secErr ? ` err=${secErr.message}` : ""}`,
      pass: !secErr && secRows.length > 0,
    });

    // ---- backend RLS: owner2 (Security boss) sees the same Security-targeted set ----
    const sb = await asUser(byKey(meta.account));
    const { data: secU, error: uErr } = await sb
      .from("handoff")
      .select("id")
      .eq("to_department_id", DEPT_SECURITY);
    backend(r, {
      query: "select handoff to Security — owner2 (user) vs service",
      mode: "user-scoped",
      expected: `owner2 sees all ${secRows.length} Security hand-offs`,
      actual: `${secU?.length ?? 0}${uErr ? ` err=${uErr.message}` : ""}`,
      pass: !uErr && (secU?.length ?? 0) === secRows.length && secRows.length > 0,
    });

    // ---- UI: "Waiting on us" tab is active and shows rows ----
    const activeTabText = (await page.locator(".scr-handoff .hi-tab.active").first().textContent())?.trim();
    step(
      r,
      '"Waiting on us" tab is the default active tab',
      /Waiting on us/.test(activeTabText || "") ? "pass" : "fail",
      `active="${activeTabText}"`,
    );

    const rowCount = await page.locator(".scr-handoff .hi-rows .hreq").count();
    step(r, "incoming hand-off rows render", rowCount > 0 ? "pass" : "fail", `rows=${rowCount}`);

    // The tab badge .n shows the count of PENDING incoming approvals (inOpenCount).
    const tabN = (await page.locator(".scr-handoff .hi-tab.active .n").first().textContent())?.trim();
    step(
      r,
      "active-tab badge == backend pending Security count",
      tabN === String(secPending.length) ? "pass" : "fail",
      `badge=${tabN} db_pending=${secPending.length}`,
    );

    // UI rows (incoming = all hand-offs to Security for this single-dept user) == backend Security count.
    step(
      r,
      "UI incoming row count == backend Security hand-off count",
      rowCount === secRows.length ? "pass" : "fail",
      `ui=${rowCount} db=${secRows.length}`,
    );

    r.evidence.screenshots.push(await shot(page, "handoffs_view_list"));

    // ---- click a pending approval row → detail panel with actions ----
    // Pick a row that is a pending approval (canAct) so .det-actions renders. Match by title.
    const target = secPending.find((h) => h.kind === "approval");
    step(r, "a pending Security approval exists to open", target ? "pass" : "fail", target?.title ?? "none");
    if (!target) throw new Error("no pending Security approval hand-off to open");

    const row = page.locator(".scr-handoff .hi-rows .hreq", { hasText: target.title }).first();
    const rowFound = (await row.count()) > 0;
    step(r, "target approval row present in list", rowFound ? "pass" : "fail", `title="${target.title}"`);
    if (!rowFound) throw new Error(`row for "${target.title}" not found in list`);

    await row.click();
    await page.waitForSelector(".scr-handoff .hreq.sel", { timeout: 10000 });

    // Detail panel + title render for the selected request.
    await page.waitForSelector(".scr-handoff .hi-detail .det .det-title", { timeout: 10000 });
    const detTitle = (await page.locator(".scr-handoff .hi-detail .det-title").first().textContent())?.trim();
    step(r, "detail panel shows selected request title", detTitle === target.title ? "pass" : "fail", `det-title="${detTitle}"`);

    // .det-actions with Approve / Request changes / Reject visible (target dept = Security, owner2 = boss).
    await page.waitForSelector(".scr-handoff .det-actions .act-btns", { timeout: 10000 });
    const actionsVisible = await page.locator(".scr-handoff .det-actions .act-btns").first().isVisible();
    step(r, "det-actions panel visible for incoming approval", actionsVisible ? "pass" : "fail");

    const btnTexts = (await page.locator(".scr-handoff .det-actions .act-btns .btn").allTextContents()).map((s) =>
      s.trim(),
    );
    const hasApprove = btnTexts.some((t) => /Approve/i.test(t));
    const hasChanges = btnTexts.some((t) => /Request changes/i.test(t));
    const hasReject = btnTexts.some((t) => /Reject/i.test(t));
    step(
      r,
      "Approve / Request changes / Reject buttons present",
      hasApprove && hasChanges && hasReject ? "pass" : "fail",
      `btns=${JSON.stringify(btnTexts)}`,
    );

    // The "us" dept chip in the detail flow should read Security (owner2's dept is the target).
    const usChip = (await page.locator(".scr-handoff .det .det-flow .dchip.us").first().textContent())?.trim();
    step(r, 'detail flow marks Security as "us" (target dept)', /Security/.test(usChip || "") ? "pass" : "fail", `us-chip="${usChip}"`);

    r.evidence.screenshots.push(await shot(page, "handoffs_view_detail"));
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "handoffs_view_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
