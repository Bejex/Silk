// Command palette / global search as admin1.
// Exercises: ⌘K toggle, the live search_everything RPC behind useGlobalSearch (RLS-scoped,
// SECURITY INVOKER), grouped result rendering, and selecting a result -> navigation.
// Backend: assert the RPC returns the scaffold project for the same query the UI ran, and
// that the rendered + clicked result lands on the project's route.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { byKey } from "../fixtures/accounts.mjs";
import { scaffold } from "../lib/scaffold.mjs";

export const meta = { name: "command_palette", phase: 4, account: "admin1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const s = scaffold();
  const projKey = s.project.key; // "ZZTEST"
  const projName = s.project.name; // "ZZTEST <runId> CrossDept"

  try {
    await gotoApp(page, "/");
    await page.waitForSelector(".scr-portfolio .topbar .title", { timeout: 20000 });

    // --- Open the palette. The component opens on ⌘K (document keydown) OR on a click of the
    // topbar .search affordance. Try the keyboard shortcut first; fall back to the click. ---
    const isMac = process.platform === "darwin";
    // The global CommandPalette mounts in the app shell; its document keydown listener attaches
    // after hydration (gotoApp only waits for domcontentloaded). Wait for the scrim node to exist,
    // then poll the keypress so a shortcut fired mid-hydration isn't silently dropped.
    await page.waitForSelector(".cmd-scrim", { timeout: 10000 });
    let opened = false;
    for (let i = 0; i < 5 && !opened; i++) {
      await page.keyboard.press(isMac ? "Meta+k" : "Control+k");
      opened = await page
        .waitForSelector(".cmd-scrim.open", { timeout: 1500 })
        .then(() => true)
        .catch(() => false);
    }
    step(r, "⌘K opens command palette", opened ? "pass" : "fail", `via keyboard shortcut`);
    if (!opened) {
      // Fallback: the documented topbar search trigger.
      await page.locator(".scr-portfolio .topbar .search").first().click();
      opened = await page
        .waitForSelector(".cmd-scrim.open", { timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      step(r, "topbar search opens palette", opened ? "pass" : "fail", `via .topbar .search click`);
    }
    if (!opened) throw new Error("command palette did not open via ⌘K or topbar search");

    // Input should auto-focus (component focuses after a 40ms timeout).
    await page.waitForFunction(
      () => document.activeElement === document.querySelector(".cmd .cmd-search input"),
      null,
      { timeout: 3000 },
    ).catch(() => {});

    // --- Type a query the RPC matches (the scaffold project key + tasks). ---
    await page.locator(".cmd .cmd-search input").fill(projKey);

    // Wait for the debounced (120ms) live results to render the Projects group.
    await page.waitForSelector(".cmd-results .cmd-group", { timeout: 8000 });
    await page.waitForFunction(
      (name) =>
        Array.from(document.querySelectorAll(".cmd-results .cmd-row .cmd-label")).some((el) =>
          (el.textContent || "").includes(name),
        ),
      projName,
      { timeout: 8000 },
    );

    const rowCount = await page.locator(".cmd-results .cmd-row").count();
    step(r, "results render for query", rowCount > 0 ? "pass" : "fail", `rows=${rowCount} q=${projKey}`);

    // The Projects group should be present with the scaffold project as a row.
    const groupLabels = await page.locator(".cmd-results .cmd-group .cmd-group-label").allTextContents();
    const hasProjects = groupLabels.some((g) => g.startsWith("Projects"));
    step(r, "Projects group present", hasProjects ? "pass" : "fail", `groups=${JSON.stringify(groupLabels)}`);

    // Locate the exact project result row by its rendered label.
    const projRow = page.locator(".cmd-results .cmd-row", { hasText: projName }).first();
    const projRowVisible = await projRow.count();
    step(r, "scaffold project appears as a result", projRowVisible > 0 ? "pass" : "fail", `matches=${projRowVisible}`);

    r.evidence.screenshots.push(await shot(page, "command_palette_results"));

    // --- Backend (user-scoped, RLS): the RPC the palette ran returns this project. ---
    const sb = await asUser(byKey(meta.account));
    const { data: rpcRows, error: rpcErr } = await sb.rpc("search_everything", { p_q: projKey });
    const rpcProject = (rpcRows ?? []).find((row) => row.kind === "project" && row.ref === projKey);
    backend(r, {
      query: `search_everything(p_q='${projKey}') — admin1 (user JWT, SECURITY INVOKER)`,
      mode: "user-scoped",
      expected: `a project row with ref=${projKey} title="${projName}"`,
      actual: rpcErr ? `error: ${rpcErr.message}` : JSON.stringify(rpcProject ?? null),
      pass: !rpcErr && !!rpcProject && rpcProject.title === projName,
    });

    // --- Backend (service-role, ground truth): the project genuinely exists. ---
    const { data: projGT } = await service().from("project").select("id,key,name").eq("key", projKey).maybeSingle();
    backend(r, {
      query: `project where key='${projKey}' (service role)`,
      mode: "service-role",
      expected: `exists, name="${projName}"`,
      actual: JSON.stringify(projGT ?? null),
      pass: !!projGT && projGT.id === s.project.id && projGT.name === projName,
    });

    // --- Selecting the result navigates to the project route. ---
    await projRow.click();
    await page.waitForURL(`**/projects/${projKey}`, { timeout: 10000 });
    await page.waitForSelector(".scr-flow", { timeout: 15000 });
    const url = page.url();
    const onProject = url.includes(`/projects/${projKey}`);
    step(r, "selecting result navigates to project", onProject ? "pass" : "fail", `url=${url}`);

    // The project flow page should render the scaffold project's name.
    await page.waitForFunction(
      (name) => (document.querySelector(".scr-flow .ps-name")?.textContent || "").includes(name),
      projName,
      { timeout: 10000 },
    ).catch(() => {});
    const psName = (await page.locator(".scr-flow .ps-name").first().textContent())?.trim() || "";
    step(r, "landed on the correct project", psName.includes(projName) ? "pass" : "fail", `ps-name=${psName}`);

    // The palette should have closed after selection.
    const stillOpen = await page.locator(".cmd-scrim.open").count();
    step(r, "palette closes after navigation", stillOpen === 0 ? "pass" : "fail", `cmd-scrim.open=${stillOpen}`);

    r.evidence.screenshots.push(await shot(page, "command_palette_navigated"));

    // --- Negative-ish guard: a no-match query shows the empty state, no stale rows. ---
    await page.locator(".topbar .search").first().click();
    await page.waitForSelector(".cmd-scrim.open", { timeout: 5000 });
    const noMatch = "zzz-no-such-thing-" + Date.now();
    await page.locator(".cmd .cmd-search input").fill(noMatch);
    await page.waitForSelector(".cmd-results .cmd-empty", { timeout: 8000 }).catch(() => {});
    const emptyShown = await page.locator(".cmd-results .cmd-empty").count();
    const emptyRows = await page.locator(".cmd-results .cmd-row").count();
    step(
      r,
      "no-match query shows empty state",
      emptyShown === 1 && emptyRows === 0 ? "pass" : "fail",
      `empty=${emptyShown} rows=${emptyRows}`,
    );
    await page.keyboard.press("Escape");
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "command_palette_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
