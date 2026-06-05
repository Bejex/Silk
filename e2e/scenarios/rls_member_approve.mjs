// RLS NEGATIVE — a plain Member must NOT be able to approve an approval gate.
//
// Setup (owner1 = Engineering boss): INSERT an Eng→Security approval hand-off on the
// ZZTEST scaffold project. Engineering is the FROM dept (owner1 is a boss there, so the
// handoff_insert RLS policy allows it); Security is the TO (target) dept.
//
// (a) member1 (plain Engineering member, NOT in Security) calls resolve_handoff →
//     must ERROR (resolve_handoff requires is_admin() OR is_dept_boss(to_department_id)).
//     service() then confirms status is still 'pending'.
// (b) UI: member1 opens /handoffs and the hand-off — since member1 is in the FROM dept,
//     it is OUTGOING ("Waiting on others"), where canAct is false → no .det-actions
//     .btn-approve affordance.
//
// PASS = RPC denied AND status still pending AND UI affordance absent.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "rls_member_approve", phase: 2, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const title = tag("gate-neg");
  let handoffId = null;

  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    // --- Setup: owner1 (Eng boss) inserts an Eng→Security approval gate, pending. ---
    const ownerSb = await asUser(byKey("owner1"));
    // Ground-truth org id for this project (handoff_insert requires org_id = current_org_id()).
    const { data: proj } = await service().from("project").select("org_id").eq("id", sc.project.id).single();
    const orgId = proj?.org_id;

    const { data: ins, error: insErr } = await ownerSb
      .from("handoff")
      .insert({
        org_id: orgId,
        project_id: sc.project.id,
        from_department_id: sc.engDept,
        to_department_id: sc.secDept,
        kind: "approval",
        status: "pending",
        title,
        created_by: profileId("owner1@silk.test"),
      })
      .select("id, status")
      .single();

    if (insErr || !ins?.id) {
      step(r, "setup: owner1 inserts pending approval gate", "fail", insErr?.message ?? "no row returned",
        await shot(page, "rls_member_approve_setup"));
      return finish(r, bucket);
    }
    handoffId = ins.id;
    record("handoff", handoffId, { tag: title });
    created(r, "handoff", handoffId, title);
    step(r, "setup: owner1 inserts pending Eng→Security approval gate", "pass",
      `handoff=${handoffId} status=${ins.status}`);

    // --- (a) member1 attempts resolve_handoff('approve') → must be DENIED. ---
    const memberSb = await asUser(byKey("member1"));
    const { data: rpcData, error: rpcErr } = await memberSb.rpc("resolve_handoff", {
      p_handoff: handoffId,
      p_decision: "approve",
      p_note: "",
    });
    const denied = !!rpcErr;
    backend(r, {
      query: `resolve_handoff(approve) as member1 on handoff ${handoffId}`,
      mode: "user-scoped",
      expected: "ERROR — only the target department boss can resolve",
      actual: rpcErr ? `denied: ${rpcErr.message}` : `ALLOWED (returned ${JSON.stringify(rpcData)})`,
      pass: denied,
    });
    step(r, "member1 resolve_handoff(approve) denied", denied ? "pass" : "fail",
      rpcErr ? rpcErr.message : "RPC unexpectedly succeeded");

    // service() ground truth: the gate is still pending (member1 changed nothing).
    const { data: after } = await service().from("handoff").select("status, resolved_by, resolved_at").eq("id", handoffId).single();
    const stillPending = after?.status === "pending" && !after?.resolved_by && !after?.resolved_at;
    backend(r, {
      query: `select status,resolved_by,resolved_at from handoff where id=${handoffId}`,
      mode: "service-role",
      expected: "status='pending', resolved_by=null, resolved_at=null",
      actual: `status=${after?.status} resolved_by=${after?.resolved_by ?? "null"} resolved_at=${after?.resolved_at ?? "null"}`,
      pass: stillPending,
    });
    step(r, "gate still pending after denied RPC", stillPending ? "pass" : "fail",
      `status=${after?.status}`);

    // --- (b) UI: member1 opens /handoffs, finds the gate, asserts NO Approve button. ---
    await gotoApp(page, "/handoffs");
    await page.waitForSelector(".scr-handoff .hi-tabs", { timeout: 20000 });
    // Wait for the list to hydrate past "Loading requests…".
    await page
      .waitForFunction(() => !/Loading requests/.test(document.querySelector(".hi-rows")?.textContent || ""), null, { timeout: 20000 })
      .catch(() => {});

    // member1 is in the FROM dept (Eng) → the gate is OUTGOING → "Waiting on others" tab.
    const outTab = page.locator(".hi-tabs .hi-tab", { hasText: "Waiting on others" });
    await outTab.click();
    const row = page.locator(".hreq .hreq-title", { hasText: title });
    await row.waitFor({ state: "visible", timeout: 20000 });
    const rowFound = (await row.count()) > 0;
    step(r, "gate visible to member1 in 'Waiting on others'", rowFound ? "pass" : "fail",
      `rows matching title=${await row.count()}`);

    // Open the request.
    await page.locator(".hreq", { hasText: title }).first().click();
    await page.waitForSelector(".hi-detail .det", { timeout: 20000 });
    // Confirm the opened detail is the right gate.
    const detTitle = (await page.locator(".hi-detail .det-title").first().textContent())?.trim();
    step(r, "member1 opens the gate detail", detTitle === title ? "pass" : "fail",
      `det-title=${detTitle}`);

    // The Approve affordance must be ABSENT for member1.
    const approveBtns = await page.locator(".det-actions .btn-approve").count();
    r.evidence.screenshots.push(await shot(page, "rls_member_approve_detail"));
    step(r, "NO .det-actions .btn-approve for member1", approveBtns === 0 ? "pass" : "fail",
      `approve buttons in detail = ${approveBtns}`);

    // Also confirm the outgoing-request banner is shown instead (positive evidence the
    // detail rendered the non-actionable path, not just a blank panel).
    const outBanner = await page.locator(".det-actions .gate-note", { hasText: "Outgoing request" }).count();
    step(r, "detail shows outgoing (non-actionable) banner", outBanner > 0 ? "pass" : "fail",
      `outgoing banner=${outBanner}`);

    // --- RLS visibility sanity: member1 (same org) CAN read the row, service confirms it exists. ---
    const { data: memberView } = await memberSb.from("handoff").select("id, status").eq("id", handoffId).maybeSingle();
    const { data: svcView } = await service().from("handoff").select("id, status").eq("id", handoffId).single();
    backend(r, {
      query: `member1 select handoff ${handoffId} (same org, read allowed) vs service`,
      mode: "user-scoped",
      expected: "member1 sees the row (status pending); service confirms it exists",
      actual: `member1=${memberView ? memberView.status : "null"} service=${svcView?.status}`,
      pass: !!memberView && memberView.status === "pending" && svcView?.status === "pending",
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "rls_member_approve_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
