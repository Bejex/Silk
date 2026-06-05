// Kanban board scenario — owner1 (Engineering boss) on the ZZTEST Engineering workstream.
// Exercises: quick-add (todo), drag-to-column (status change), reassign (assignee + activity),
// and opening a card (navigates to /tasks/<key>). Every UI action is confirmed against the DB.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish, created } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp, dragCardToColumn } from "../lib/ui.mjs";
import { service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";

export const meta = { name: "board", phase: 1, account: "owner1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const s = scaffold();
  const boardUrl = `/projects/${s.project.key}/board/${s.engPd}`;
  const svc = service();
  const member1Id = profileId("member1@silk.test");

  try {
    await gotoApp(page, boardUrl);
    // Board hydrates then loads via TanStack Query ("Loading board…" first); wait for real cards.
    await page.waitForSelector(".tcard", { timeout: 20000 });
    await page
      .waitForFunction(() => !/Loading board/.test(document.querySelector(".board")?.textContent || ""), null, { timeout: 20000 })
      .catch(() => {});
    step(r, "board loads with cards", (await page.locator(".tcard").count()) > 0 ? "pass" : "fail",
      `cards=${await page.locator(".tcard").count()}`);

    /* ---------- 1) Quick-add into the Todo column ---------- */
    const qaTitle = tag("Board QA");
    const qaInput = page.locator('.col[data-col="todo"] .qa input');
    await qaInput.waitFor({ state: "visible", timeout: 10000 });
    await qaInput.fill(qaTitle);
    await qaInput.press("Enter");

    // Ground truth: the task lands in the Eng workstream with status 'todo' and the exact title.
    const created1 = await pollUntil(
      async () => {
        const { data } = await svc
          .from("task")
          .select("id,title,status,project_department_id")
          .eq("project_department_id", s.engPd)
          .eq("title", qaTitle)
          .maybeSingle();
        return data;
      },
      (d) => !!d && d.status === "todo",
      { timeout: 15000, label: "quick-add task row" }
    );
    record("task", created1.id, { tag: qaTitle });
    created(r, "task", created1.id, qaTitle);
    backend(r, {
      query: `task where project_department_id=${s.engPd} and title=${qaTitle}`,
      mode: "service-role",
      expected: "1 row, status=todo",
      actual: `id=${created1.id} status=${created1.status}`,
      pass: created1.status === "todo" && created1.project_department_id === s.engPd,
    });

    // UI: a card with that title renders in the board.
    await page.waitForFunction(
      (t) => Array.from(document.querySelectorAll(".tcard .tc-title")).some((el) => el.textContent?.trim() === t),
      qaTitle,
      { timeout: 15000 }
    ).catch(() => {});
    const cardRendered = await page.locator(".tcard .tc-title", { hasText: qaTitle }).count();
    step(r, "quick-add card renders", cardRendered > 0 ? "pass" : "fail", `matchingCards=${cardRendered}`);
    r.evidence.screenshots.push(await shot(page, "board_quickadd"));

    /* ---------- 2) Drag ZZTEST-1 (task A, todo) to Doing ---------- */
    await page.locator(`.tcard[data-key="${s.tasks.A.key}"]`).first().waitFor({ state: "visible", timeout: 10000 });
    await dragCardToColumn(page, s.tasks.A.key, "doing");

    const dragged = await pollUntil(
      async () => {
        const { data } = await svc.from("task").select("status").eq("id", s.tasks.A.id).maybeSingle();
        return data;
      },
      (d) => !!d && d.status === "doing",
      { timeout: 15000, label: "drag task A → doing" }
    );
    backend(r, {
      query: `task ${s.tasks.A.key} status after drag`,
      mode: "service-role",
      expected: "doing",
      actual: dragged.status,
      pass: dragged.status === "doing",
    });
    step(r, "drag moved card to Doing", dragged.status === "doing" ? "pass" : "fail", `status=${dragged.status}`);
    r.evidence.screenshots.push(await shot(page, "board_drag"));

    /* ---------- 3) Reassign ZZTEST-2 (task B) to member1 via the AssigneePicker ---------- */
    // The reassign control is now the ported AssigneePicker (.asn-trigger → .asn.open → .dd-menu),
    // which is department-scoped (BUG-4 fix: only the workstream dept's members) and flips up/down
    // with an internal scroll so it never clips off-screen (BUG-1 fix). member1 is in Engineering,
    // so they appear in the picker's "Department" section.
    const cardB = page.locator(`.tcard[data-key="${s.tasks.B.key}"]`).first();
    await cardB.scrollIntoViewIfNeeded();
    await cardB.locator(".asn-trigger").click();
    await cardB.locator(".asn.open .dd-menu").waitFor({ state: "visible", timeout: 10000 }); // picker opened
    const opt = cardB.locator(".asn.open .dd-menu .dd-opt").filter({ has: page.locator(".nm", { hasText: "Member One" }) }).first();
    await opt.waitFor({ state: "visible", timeout: 10000 });

    // BUG-1 fix assertion: the option must sit fully within the viewport. The old .amenu opened
    // upward with no max-height/scroll, so for a card high in a column the upper options landed
    // above the viewport (negative y) and were unclickable; the new picker flips placement.
    const optBox = await opt.boundingBox();
    const vpH = page.viewportSize()?.height ?? 0;
    const inViewport = !!optBox && optBox.y >= 0 && optBox.y + optBox.height <= vpH;
    step(r, "reassign option is within the viewport (BUG-1 fix)", inViewport ? "pass" : "fail",
      `box.y=${optBox?.y?.toFixed(0)} (viewport h=${vpH})`);

    await opt.click({ timeout: 6000 });
    r.evidence.screenshots.push(await shot(page, "board_reassign"));

    const reassigned = await pollUntil(
      async () => {
        const { data } = await svc.from("task").select("assignee_id").eq("id", s.tasks.B.id).maybeSingle();
        return data;
      },
      (d) => !!d && d.assignee_id === member1Id,
      { timeout: 15000, label: "reassign task B → member1" }
    ).catch((e) => ({ assignee_id: `poll-failed: ${e.message}` }));
    backend(r, {
      query: `task ${s.tasks.B.key} assignee_id after UI reassign`,
      mode: "service-role",
      expected: member1Id,
      actual: String(reassigned.assignee_id),
      pass: reassigned.assignee_id === member1Id,
    });

    // An activity row (assigned|reassigned, scope=task, scope_id=task B) must accompany the write.
    const activity = await pollUntil(
      async () => {
        const { data } = await svc
          .from("activity")
          .select("id,type,scope,scope_id")
          .eq("scope", "task")
          .eq("scope_id", s.tasks.B.id)
          .in("type", ["assigned", "reassigned"])
          .order("created_at", { ascending: false });
        return data ?? [];
      },
      (rows) => rows.length > 0,
      { timeout: 15000, label: "reassign activity row" }
    ).catch(() => []);
    backend(r, {
      query: `activity scope=task scope_id=${s.tasks.B.id} type in (assigned,reassigned)`,
      mode: "service-role",
      expected: ">=1 row",
      actual: `${activity.length} (type=${activity[0]?.type})`,
      pass: activity.length > 0,
    });
    step(r, "reassign + activity recorded", reassigned.assignee_id === member1Id && activity.length > 0 ? "pass" : "fail",
      `assignee=${reassigned.assignee_id} activity=${activity.length}`);

    /* ---------- 4) Open a card → /tasks/<key> ---------- */
    // The picker auto-closes on pick; close it defensively if it somehow stayed open.
    if (await cardB.locator(".asn.open").count()) {
      await cardB.locator(".asn-trigger").click().catch(() => {});
    }
    // Re-resolve the quick-add card and click its title region (avatar menu stops propagation).
    const openCard = page.locator(".tcard", { has: page.locator(".tc-title", { hasText: qaTitle }) }).first();
    await openCard.locator(".tc-title").click();
    await page.waitForURL((u) => /\/tasks\/[^/]+$/.test(new URL(u).pathname), { timeout: 10000 });
    const path = new URL(page.url()).pathname;
    step(r, "card opens task detail", /\/tasks\/[^/]+$/.test(path) ? "pass" : "fail", `url=${path}`);
    r.evidence.screenshots.push(await shot(page, "board_open_task"));
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "board_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
