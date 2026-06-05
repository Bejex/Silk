// projects_flow — Project Flow View as admin1.
// From portfolio click the ZZTEST .pcard → /projects/<key>. Assert the flow view renders the
// project name, BOTH workstream nodes (Engineering + Security), and the project tabs
// (Flow/Board/Hand-offs/Chat/Files). Backend: service() confirms 2 non-milestone workstreams.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { service } from "../lib/db.mjs";
import { scaffold } from "../lib/scaffold.mjs";

export const meta = { name: "projects_flow", phase: 3, account: "admin1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    // ---- portfolio loads ----
    await gotoApp(page, "/");
    await page.waitForSelector(".scr-portfolio .topbar .title", { timeout: 20000 });
    await page.waitForSelector(".pgrid .pcard", { timeout: 20000 });
    await page
      .waitForFunction(
        () => !/Loading projects/.test(document.querySelector(".pgrid")?.textContent || ""),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});

    // Find the ZZTEST scaffold card by its key text and click it.
    const zCard = page.locator(".pcard", { hasText: sc.project.key }).first();
    const found = (await zCard.count()) > 0;
    step(r, "ZZTEST project card present on portfolio", found ? "pass" : "fail", `key=${sc.project.key}`);
    if (!found) throw new Error("ZZTEST .pcard not found on portfolio");

    await zCard.click();

    // ---- flow view loads ----
    await page.waitForURL(`**/projects/${sc.project.key}`, { timeout: 20000 });
    await page.waitForSelector(".scr-flow .proj-sub", { timeout: 20000 });
    // Flow canvas hydrates then loads workstreams via TanStack Query — wait for nodes.
    await page.waitForSelector(".flow-canvas .wnode", { timeout: 20000 });
    await page
      .waitForFunction(
        () => !/Loading flow/.test(document.querySelector(".flow-canvas")?.textContent || ""),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});

    const onProjectUrl = page.url().includes(`/projects/${sc.project.key}`);
    step(r, "navigated to project flow view", onProjectUrl ? "pass" : "fail", page.url());

    // ---- project name renders ----
    const psName = (await page.locator(".scr-flow .proj-sub .ps-name").first().textContent())?.trim();
    const nameOk = psName === sc.project.name;
    step(r, "flow view renders project name", nameOk ? "pass" : "fail", `ps-name="${psName}" expected="${sc.project.name}"`);

    const psKey = (await page.locator(".scr-flow .proj-sub .ps-key").first().textContent())?.trim();
    step(r, "flow view renders project key", psKey === sc.project.key ? "pass" : "fail", `ps-key="${psKey}"`);

    // ---- both workstream nodes render (non-milestone .wnode, dept name in .wname) ----
    // milestone nodes carry an extra .milestone class; workstream nodes don't.
    const wsCount = await page.locator(".flow-canvas .wnode:not(.milestone)").count();
    step(r, "two workstream nodes render", wsCount === 2 ? "pass" : "fail", `wnode(non-milestone)=${wsCount}`);

    const wnames = (await page.locator(".flow-canvas .wnode:not(.milestone) .wname").allTextContents()).map((s) =>
      s.trim(),
    );
    const hasEng = wnames.includes("Engineering");
    const hasSec = wnames.includes("Security");
    step(
      r,
      "Engineering + Security workstream nodes shown",
      hasEng && hasSec ? "pass" : "fail",
      `names=${JSON.stringify(wnames)}`,
    );

    // ---- project tabs (.proj-tabs) ----
    const tabTexts = (await page.locator(".scr-flow .proj-tabs .ptab").allTextContents()).map((s) => s.trim());
    // W3: Chat tab removed (project chat now lives in Messages); Activity added as a real tab.
    const expectedTabs = ["Flow", "Board", "Hand-offs", "Files", "Activity"];
    const tabsOk = expectedTabs.every((t) => tabTexts.some((tt) => tt.includes(t)));
    const noChatTab = !tabTexts.some((tt) => tt.includes("Chat"));
    step(r, "project tabs render Flow/Board/Hand-offs/Files/Activity (no Chat)", tabsOk && noChatTab ? "pass" : "fail", `tabs=${JSON.stringify(tabTexts)}`);

    r.evidence.screenshots.push(await shot(page, "projects_flow"));

    // ---- backend (ground truth) ----
    const { data: pds, error: pdErr } = await service()
      .from("project_department")
      .select("id, department_id, is_milestone, department:department_id(name)")
      .eq("project_id", sc.project.id)
      .eq("is_milestone", false);
    const wsRows = pds ?? [];
    const deptNames = wsRows.map((p) => p.department?.name).filter(Boolean).sort();
    const backendOk =
      !pdErr && wsRows.length === 2 && deptNames.includes("Engineering") && deptNames.includes("Security");
    backend(r, {
      query: "select project_department where project_id=ZZTEST and is_milestone=false",
      mode: "service-role",
      expected: "2 workstreams: Engineering + Security",
      actual: `count=${wsRows.length} depts=${JSON.stringify(deptNames)}${pdErr ? ` err=${pdErr.message}` : ""}`,
      pass: backendOk,
    });

    // ---- UI ↔ data consistency ----
    step(
      r,
      "UI workstream count == backend non-milestone workstreams",
      wsCount === wsRows.length ? "pass" : "fail",
      `ui=${wsCount} db=${wsRows.length}`,
    );
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "projects_flow_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
