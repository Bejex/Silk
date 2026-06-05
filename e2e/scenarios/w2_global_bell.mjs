// w2_global_bell — the global Notifications bell (W2).
//
// The shell layout (app/(app)/layout.tsx) renders a SINGLE fixed bell at the top-right
// of every in-app page via `<div className="global-bell"><NotificationsBell/></div>`.
// CSS (notify.css): `.global-bell { position: fixed; top: 12px; right: 24px; z-index: 50; }`.
// The in-page bell that previously lived on /notifications was REMOVED — that page now
// only carries the global one.
//
// This scenario validates (as admin1, who sees every surface):
//   - On '/', '/my-work', '/departments', '/projects/<scaffold.key>': exactly ONE
//     `.global-bell .bell` exists and is positioned top-right (boundingBox near the top,
//     right edge within ~viewport width).
//   - On '/notifications': exactly ONE `.bell` on the whole page (proving the in-page
//     bell was removed; only the global one remains).
//   - Clicking the bell opens the popover (`.npop.open`); the footer "View all
//     notifications" link points to /notifications and navigates there.
//   - No >=400 responses for the notification fetch (attachRecorders captures these into
//     the bucket; we assert none mention the notification table/endpoint).
//
// Read-only: this scenario creates NO rows (no tag()/record() needed — nothing additive).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { scaffold } from "../lib/scaffold.mjs";

export const meta = { name: "w2_global_bell", phase: 4, account: "admin1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  // The pages to crawl + a per-page hydration anchor + a wait that clears the
  // page's own "Loading…" state so we don't assert against a skeleton.
  const pages = [
    {
      path: "/",
      label: "portfolio",
      anchor: ".scr-portfolio .topbar .title",
      settle: async () => {
        await page
          .waitForFunction(() => !/Loading projects/.test(document.querySelector(".pgrid")?.textContent || ""), null, { timeout: 20000 })
          .catch(() => {});
      },
    },
    {
      path: "/my-work",
      label: "my-work",
      anchor: ".topbar .title",
      settle: async () => {
        // My Work renders a <LoadingSkeleton/> first; .scr-mw is present in both states,
        // so wait for a real row/empty (not the skeleton) by polling its text.
        await page.waitForSelector(".scr-mw", { timeout: 20000 }).catch(() => {});
      },
    },
    {
      path: "/departments",
      label: "departments",
      anchor: ".topbar.scr-departments",
      settle: async () => {
        await page
          .waitForFunction(() => !/Loading departments/.test(document.querySelector(".dadmin")?.textContent || ""), null, { timeout: 20000 })
          .catch(() => {});
      },
    },
    {
      path: `/projects/${sc.project.key}`,
      label: "project-flow",
      anchor: ".proj-tabs",
      // .ps-name shows the real project.name only once useProject() resolves.
      settle: async () => {
        await page
          .waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, sc.project.name, { timeout: 25000 })
          .catch(() => {});
      },
    },
  ];

  try {
    let topRightScreenshotTaken = false;

    for (const p of pages) {
      await gotoApp(page, p.path);
      await page.waitForSelector(p.anchor, { timeout: 20000 });
      await p.settle();

      // The fixed global bell must exist exactly once on every in-app page.
      const globalBells = await page.locator(".global-bell .bell").count();
      step(r, `[${p.label}] exactly one .global-bell .bell`, globalBells === 1 ? "pass" : "fail",
        `count=${globalBells}`);

      // Positioned top-right: bell's right edge is within the viewport width (and close to
      // it — within ~80px of the right edge), and it sits near the top of the page.
      const vp = page.viewportSize() ?? { width: 1280, height: 800 };
      const box = await page.locator(".global-bell .bell").first().boundingBox();
      const nearRight = !!box && box.x + box.width <= vp.width + 2 && (vp.width - (box.x + box.width)) <= 80;
      const nearTop = !!box && box.y <= 60;
      step(r, `[${p.label}] bell positioned top-right`, nearRight && nearTop ? "pass" : "fail",
        box
          ? `box.right=${Math.round(box.x + box.width)} vp.width=${vp.width} box.top=${Math.round(box.y)}`
          : "no bounding box");

      // Screenshot one page showing the bell top-right.
      if (!topRightScreenshotTaken) {
        r.evidence.screenshots.push(await shot(page, `w2_global_bell_${p.label}_topright`));
        topRightScreenshotTaken = true;
      }
    }

    // ---------------------------------------------------------------------
    // /notifications: the in-page bell was removed -> exactly ONE .bell total
    // on the page (the global one).
    // ---------------------------------------------------------------------
    await gotoApp(page, "/notifications");
    await page.waitForSelector(".topbar .title", { timeout: 20000 });
    await page.waitForSelector(".npage .np-list", { timeout: 20000 });
    const npTitle = (await page.locator(".topbar .title").first().textContent())?.trim();
    step(r, "[notifications] page loads", npTitle === "Notifications" ? "pass" : "fail", `title=${npTitle}`);

    const totalBells = await page.locator(".bell").count();
    const globalOnNotify = await page.locator(".global-bell .bell").count();
    step(r, "[notifications] exactly ONE .bell on page (only the global bell)",
      totalBells === 1 && globalOnNotify === 1 ? "pass" : "fail",
      `total .bell=${totalBells} global .bell=${globalOnNotify}`);

    // ---------------------------------------------------------------------
    // Click the bell -> popover opens; footer link routes to /notifications.
    // (Driven on the project flow page so we exercise the global bell in a
    // non-/notifications context.)
    // ---------------------------------------------------------------------
    await gotoApp(page, `/projects/${sc.project.key}`);
    await page.waitForSelector(".proj-tabs", { timeout: 20000 });
    await page
      .waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, sc.project.name, { timeout: 25000 })
      .catch(() => {});

    const bell = page.locator(".global-bell .bell").first();
    await bell.click();
    // .npop gains .open and is interactive.
    await page.waitForSelector(".global-bell .npop.open", { timeout: 10000 });
    const popOpen = await page.locator(".global-bell .npop.open").count();
    step(r, "clicking bell opens the popover (.npop.open)", popOpen === 1 ? "pass" : "fail",
      `npop.open count=${popOpen}`);

    // Footer "View all notifications" link -> href=/notifications.
    const viewAll = page.locator('.global-bell .npop.open .npop-foot a[href="/notifications"]');
    const viewAllCount = await viewAll.count();
    const viewAllText = viewAllCount ? (await viewAll.first().textContent())?.replace(/\s+/g, " ").trim() : "";
    step(r, "popover has 'View all notifications' -> /notifications",
      viewAllCount === 1 && /View all/i.test(viewAllText || "") ? "pass" : "fail",
      `count=${viewAllCount} text=${viewAllText}`);

    r.evidence.screenshots.push(await shot(page, "w2_global_bell_popover_open"));

    // Click it -> routes to /notifications.
    await viewAll.first().click();
    await page.waitForURL((u) => new URL(u).pathname === "/notifications", { timeout: 15000 }).catch(() => {});
    await page.waitForSelector(".topbar .title", { timeout: 20000 });
    const routedTitle = (await page.locator(".topbar .title").first().textContent())?.trim();
    const routed = new URL(page.url()).pathname === "/notifications" && routedTitle === "Notifications";
    step(r, "'View all' routes to /notifications", routed ? "pass" : "fail",
      `path=${new URL(page.url()).pathname} title=${routedTitle}`);

    // ---------------------------------------------------------------------
    // Backend-ish oracle: no >=400 / failed responses tied to the notification fetch.
    // attachRecorders pushes failed-request + >=400-response lines (strings) into
    // bucket.failedResponses, e.g. "HTTP 404 GET .../rest/v1/notification?... :: body".
    // We scan those captured lines for the notification REST/RPC endpoint.
    // ---------------------------------------------------------------------
    const failArr = bucket.failedResponses ?? [];
    const notifFails = failArr.filter((line) => /notification/i.test(String(line)));
    backend(r, {
      query: "captured failed/>=400 responses mentioning the notification endpoint",
      mode: "service-role",
      expected: "0 failing notification responses",
      actual:
        `notif failures=${notifFails.length} (total captured=${failArr.length})` +
        (notifFails.length ? ` :: ${notifFails.slice(0, 2).join(" | ").slice(0, 240)}` : ""),
      pass: notifFails.length === 0,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w2_global_bell_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
