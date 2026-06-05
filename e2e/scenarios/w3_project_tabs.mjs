// W3 — Project shared-layout tabs, as admin1.
//
// The project shell (app/(app)/projects/[key]/layout.tsx) renders the topbar,
// project sub-header and tab bar ONCE for the non-board tabs (Flow/Files/Activity);
// the board route opts out and renders its own (3-segment) header. This scenario
// validates that shell:
//   (1) the tab bar shows exactly Flow, Board, Hand-offs, Files, Activity — and NO "Chat"
//       (project tabs no longer include Chat; chat lives elsewhere).
//   (2) clicking the Activity .ptab navigates to /projects/<key>/activity and the
//       activity panel (.scr-activity) renders with no page error / 404.
//   (3) clicking the topbar .search box dispatches 'orbit:open-command' and the
//       global CommandPalette overlay (.cmd-scrim.open) opens.
//   (4) Share (admin1 is canWrite): clicking the Share button in .ps-actions flips
//       its label to "Copied" and writes location.origin + "/projects/<key>" to the
//       clipboard (context granted clipboard-read/write permissions).
//   (5) the board route renders exactly ONE header.topbar (no double-wrapping by the
//       shell — the board opt-out is in effect).
//
// Read-only / non-mutating: no rows created (clipboard write is client-only), so
// nothing is tagged or recorded.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { scaffold } from "../lib/scaffold.mjs";

export const meta = { name: "w3_project_tabs", phase: 3, account: "admin1" };

const EXPECTED_TABS = ["Flow", "Board", "Hand-offs", "Files", "Activity"];

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const s = scaffold();
  const projKey = s.project.key;
  const projName = s.project.name;

  // Clipboard permissions so the Share button's navigator.clipboard.writeText works
  // and we can read it back via page.evaluate(navigator.clipboard.readText()).
  const ctx = await contextFor(browser, meta.account, {
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  try {
    // --- load the project flow tab (shell entry point) ---
    await gotoApp(page, "/projects/" + projKey);
    await page.waitForSelector(".scr-flow .proj-tabs", { timeout: 20000 });
    // The sub-header shows the real project name once useProject() resolves (the key is
    // only a not-loaded fallback). Wait for it so Share / canWrite affordances are stable.
    await page
      .waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, projName, { timeout: 25000 })
      .catch(() => {});

    // --- (1) tab labels === Flow, Board, Hand-offs, Files, Activity, and NO Chat ---
    const tabLabels = (await page.locator(".scr-flow .proj-tabs .ptab").allTextContents()).map((t) =>
      t.replace(/\s+/g, " ").trim(),
    );
    const labelsMatch =
      tabLabels.length === EXPECTED_TABS.length && EXPECTED_TABS.every((t, i) => tabLabels[i] === t);
    step(r, "tab labels are Flow/Board/Hand-offs/Files/Activity", labelsMatch ? "pass" : "fail",
      `tabs=${JSON.stringify(tabLabels)}`);

    const hasChat = tabLabels.some((t) => /chat/i.test(t));
    step(r, "NO Chat tab in project tab bar", !hasChat ? "pass" : "fail",
      `hasChat=${hasChat} tabs=${JSON.stringify(tabLabels)}`);

    // Screenshot the tab bar.
    r.evidence.screenshots.push(await shot(page, "w3_proj_tabs"));

    // --- (2) Activity tab navigates + panel renders (no error/404) ---
    await page.locator(".scr-flow .proj-tabs .ptab", { hasText: "Activity" }).first().click();
    await page.waitForURL(`**/projects/${projKey}/activity`, { timeout: 15000 });
    const onActivity = page.url().includes(`/projects/${projKey}/activity`);
    // The activity panel root renders regardless of whether there is any activity (it
    // shows the filter bar + a loading/empty/populated body). 404s render Next's error UI.
    const panelOk = await page
      .waitForSelector(".scr-activity .act-filters", { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    const has404 = (await page.locator("text=/404|This page could not be found/i").count()) > 0;
    step(r, "Activity tab -> /activity URL", onActivity ? "pass" : "fail", `url=${page.url()}`);
    step(r, "activity panel renders (no 404)", panelOk && !has404 ? "pass" : "fail",
      `panel=${panelOk} has404=${has404}`,
      panelOk && !has404 ? undefined : await shot(page, "w3_activity"));
    r.evidence.screenshots.push(await shot(page, "w3_activity_panel"));

    // --- (3) topbar .search opens the CommandPalette overlay ---
    // The palette is a lazy global overlay; its scrim node must exist before we click.
    await page.waitForSelector(".cmd-scrim", { timeout: 15000 });
    let paletteOpen = false;
    for (let i = 0; i < 4 && !paletteOpen; i++) {
      await page.locator(".topbar .search").first().click();
      paletteOpen = await page
        .waitForSelector(".cmd-scrim.open", { timeout: 2000 })
        .then(() => true)
        .catch(() => false);
    }
    step(r, "topbar search opens CommandPalette", paletteOpen ? "pass" : "fail",
      `cmd-scrim.open=${paletteOpen}`, paletteOpen ? undefined : await shot(page, "w3_palette"));
    if (paletteOpen) {
      await page.keyboard.press("Escape");
      await page.waitForSelector(".cmd-scrim.open", { state: "detached", timeout: 3000 }).catch(() => {});
    }

    // --- (4) Share button -> "Copied" + clipboard holds the project URL ---
    // admin1 is canWrite, so .ps-actions (with the Share button) renders. Go back to a
    // non-board tab where the shell sub-header (and Share) lives.
    await gotoApp(page, "/projects/" + projKey);
    await page.waitForSelector(".scr-flow .ps-actions", { timeout: 20000 });
    const shareBtn = page.locator(".scr-flow .ps-actions button.btn-secondary").filter({ hasText: /Share|Copied/ }).first();
    const beforeLabel = (await shareBtn.textContent())?.replace(/\s+/g, " ").trim();
    await shareBtn.click();
    // The label flips to "Copied" for 1.5s before reverting; assert it within that window.
    const flipped = await page
      .waitForFunction(
        () =>
          Array.from(document.querySelectorAll(".scr-flow .ps-actions button.btn-secondary")).some((b) =>
            /Copied/.test(b.textContent || ""),
          ),
        null,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    step(r, "Share button flips label to 'Copied'", flipped ? "pass" : "fail",
      `before='${beforeLabel}' flipped=${flipped}`, flipped ? undefined : await shot(page, "w3_share"));

    const expectedUrl = await page.evaluate(
      (k) => location.origin + "/projects/" + k,
      projKey,
    );
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "(read failed)");
    const clipOk = clip === expectedUrl;
    step(r, "clipboard holds the project share URL", clipOk ? "pass" : "fail",
      `clip='${clip}' expected='${expectedUrl}'`);
    r.evidence.screenshots.push(await shot(page, "w3_share_copied"));

    // --- (5) board route renders exactly ONE header.topbar (no double-wrap) ---
    await gotoApp(page, `/projects/${projKey}/board/${s.engPd}`);
    // Board brings its own 3-segment header + sub-header; wait for the board shell.
    await page.waitForSelector(".scr-board, .scr-board .proj-tabs", { timeout: 20000 }).catch(() => {});
    await page.waitForSelector("header.topbar", { timeout: 20000 });
    const topbarCount = await page.locator("header.topbar").count();
    step(r, "board route has exactly ONE header.topbar", topbarCount === 1 ? "pass" : "fail",
      `header.topbar count=${topbarCount}`, topbarCount === 1 ? undefined : await shot(page, "w3_board_header"));
    r.evidence.screenshots.push(await shot(page, "w3_board"));
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w3_project_tabs_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
