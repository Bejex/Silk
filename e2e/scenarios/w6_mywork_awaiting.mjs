// W6 — My Work "Awaiting approval" vs the boss "Gates I need to approve" split.
//
// One pending Eng→Security approval gate, two personas, two sections:
//   - member1 (plain Engineering member; Eng is the gate's FROM dept) → the gate
//     is THEIR team's outgoing work waiting on Security, so it lands in the
//     read-only "Awaiting approval" section (AwaitingGateRow — a muted "Waiting"
//     indicator, NO Approve/Reject). member1 leads no dept, so the boss-only
//     "Gates I need to approve" section must be ABSENT entirely.
//   - owner2 (Security owner; Sec is the gate's TO dept) → owner2 is the approver,
//     so the same gate lands in "Gates I need to approve" (GateRow — WITH the
//     Approve/Reject buttons). Sec is not the gate's from dept, so it must NOT
//     also appear in owner2's "Awaiting approval".
//
// Setup mirrors rls_member_approve.mjs: owner1 (Eng boss) inserts the pending gate
// (handoff_insert RLS allows it because Eng is the FROM dept). Gate is left PENDING.
//
// PASS = correct section per persona, correct affordance presence/absence, AND
// service() confirms exactly one pending Eng→Sec approval handoff with the tag.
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

export const meta = { name: "w6_mywork_awaiting", phase: 3, account: "member1" };

// Wait for the My Work screen to hydrate past its loading skeleton.
async function waitForMyWorkHydrated(page) {
  await page.waitForSelector(".scr-mw", { timeout: 20000 });
  // The page renders <LoadingSkeleton> (.mw-skel) until useMyWork resolves; the
  // live tree is .mw-live (or .mw-stage for the empty state). Wait until the
  // skeleton is gone and one of those is present.
  await page
    .waitForFunction(
      () => {
        const root = document.querySelector(".scr-mw");
        if (!root) return false;
        if (root.querySelector(".mw-skel")) return false;
        return !!root.querySelector(".mw-live") || !!root.querySelector(".mw-stage");
      },
      null,
      { timeout: 25000 },
    )
    .catch(() => {});
}

// Locator for a My Work section (.mw-sec) whose header label (.mw-sec-head .lbl)
// is exactly `label`.
function sectionByLabel(page, label) {
  return page.locator(".mw-sec", {
    has: page.locator(".mw-sec-head .lbl", { hasText: new RegExp(`^${label}$`) }),
  });
}

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const title = tag("await-gate");
  let handoffId = null;

  // member1 (Eng member) is meta.account → primary persona context.
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  // owner2 (Security boss) → second persona context, opened in the same scenario.
  const ctx2 = await contextFor(browser, "owner2");
  const page2 = await ctx2.newPage();
  attachRecorders(page2, bucket);

  try {
    // --- Setup: owner1 (Eng boss) inserts an Eng→Security approval gate, PENDING. ---
    const ownerSb = await asUser(byKey("owner1"));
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
        await shot(page, "w6_setup"));
      return finish(r, bucket);
    }
    handoffId = ins.id;
    record("handoff", handoffId, { tag: title });
    created(r, "handoff", handoffId, title);
    step(r, "setup: owner1 inserts pending Eng→Security approval gate", "pass",
      `handoff=${handoffId} status=${ins.status}`);

    // ================= member1 (Eng member) — "Awaiting approval" =================
    await gotoApp(page, "/my-work");
    await waitForMyWorkHydrated(page);

    const awaitingSec = sectionByLabel(page, "Awaiting approval");
    await awaitingSec.first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
    const awaitingExists = (await awaitingSec.count()) > 0;
    step(r, "member1: 'Awaiting approval' section exists", awaitingExists ? "pass" : "fail",
      `sections=${await awaitingSec.count()}`, awaitingExists ? undefined : await shot(page, "w6_member_no_awaiting"));

    // The gate row inside that section (rows are .grow with the title in .gt).
    const awaitingRow = awaitingSec.locator(".mw-card .grow", { has: page.locator(".gt", { hasText: title }) });
    await awaitingRow.first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    const awaitingRowCount = await awaitingRow.count();
    step(r, "member1: tagged gate appears in 'Awaiting approval'", awaitingRowCount === 1 ? "pass" : "fail",
      `rows matching title in section=${awaitingRowCount}`,
      awaitingRowCount === 1 ? undefined : await shot(page, "w6_member_row"));

    // READ-ONLY: that row must carry NO Approve/Reject buttons (.gacts has only a
    // muted "Awaiting …" span for AwaitingGateRow; GateRow would have .btn).
    const memberRowBtns = awaitingRowCount > 0 ? await awaitingRow.first().locator(".gacts button").count() : -1;
    step(r, "member1: NO Approve/Reject buttons in the awaiting row (read-only)",
      memberRowBtns === 0 ? "pass" : "fail", `buttons in row .gacts=${memberRowBtns}`,
      memberRowBtns === 0 ? undefined : await shot(page, "w6_member_buttons"));

    // The boss-only "Gates I need to approve" section must be ABSENT for member1
    // (member1 leads no department).
    const memberGatesSec = sectionByLabel(page, "Gates I need to approve");
    const memberGatesCount = await memberGatesSec.count();
    step(r, "member1: 'Gates I need to approve' section ABSENT", memberGatesCount === 0 ? "pass" : "fail",
      `boss sections=${memberGatesCount}`, memberGatesCount === 0 ? undefined : await shot(page, "w6_member_boss_section"));

    r.evidence.screenshots.push(await shot(page, "w6_member1_mywork"));

    // ================= owner2 (Security boss) — "Gates I need to approve" =================
    await gotoApp(page2, "/my-work");
    await waitForMyWorkHydrated(page2);

    const gatesSec = sectionByLabel(page2, "Gates I need to approve");
    await gatesSec.first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
    const gatesExists = (await gatesSec.count()) > 0;
    step(r, "owner2: 'Gates I need to approve' section exists", gatesExists ? "pass" : "fail",
      `sections=${await gatesSec.count()}`, gatesExists ? undefined : await shot(page2, "w6_owner_no_gates"));

    const gateRow = gatesSec.locator(".mw-card .grow", { has: page2.locator(".gt", { hasText: title }) });
    await gateRow.first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    const gateRowCount = await gateRow.count();
    step(r, "owner2: tagged gate appears in 'Gates I need to approve'", gateRowCount === 1 ? "pass" : "fail",
      `rows matching title in section=${gateRowCount}`,
      gateRowCount === 1 ? undefined : await shot(page2, "w6_owner_row"));

    // ACTIONABLE: the GateRow must expose both Approve and Reject buttons.
    let approveBtns = -1;
    let rejectBtns = -1;
    if (gateRowCount > 0) {
      const acts = gateRow.first().locator(".gacts");
      approveBtns = await acts.locator("button.btn-primary", { hasText: "Approve" }).count();
      rejectBtns = await acts.locator("button.btn-secondary", { hasText: "Reject" }).count();
    }
    const hasBoth = approveBtns === 1 && rejectBtns === 1;
    step(r, "owner2: Approve + Reject buttons present on the gate row", hasBoth ? "pass" : "fail",
      `approve=${approveBtns} reject=${rejectBtns}`, hasBoth ? undefined : await shot(page2, "w6_owner_buttons"));

    // The gate is NOT owner2's own outgoing work (Sec ≠ from dept), so it must NOT
    // also land in owner2's "Awaiting approval". (Section may be absent or, if it
    // exists for other reasons, must not contain THIS gate.)
    const owner2Awaiting = sectionByLabel(page2, "Awaiting approval");
    const owner2AwaitingHasGate = await owner2Awaiting
      .locator(".mw-card .grow", { has: page2.locator(".gt", { hasText: title }) })
      .count();
    step(r, "owner2: gate NOT mis-filed under 'Awaiting approval'", owner2AwaitingHasGate === 0 ? "pass" : "fail",
      `tagged rows in owner2 'Awaiting approval'=${owner2AwaitingHasGate}`,
      owner2AwaitingHasGate === 0 ? undefined : await shot(page2, "w6_owner_misfiled"));

    r.evidence.screenshots.push(await shot(page2, "w6_owner2_mywork"));

    // ================= BACKEND: exactly one pending Eng→Sec approval w/ the tag =================
    const { data: gateRows } = await service()
      .from("handoff")
      .select("id, status, kind, from_department_id, to_department_id, title")
      .eq("project_id", sc.project.id)
      .eq("from_department_id", sc.engDept)
      .eq("to_department_id", sc.secDept)
      .eq("kind", "approval")
      .eq("status", "pending")
      .eq("title", title);
    const exactlyOne =
      (gateRows?.length ?? 0) === 1 && gateRows[0].id === handoffId;
    backend(r, {
      query: `pending Eng→Sec approval handoffs titled '${title}' on project ${sc.project.id}`,
      mode: "service-role",
      expected: "exactly 1 row (the gate we created), still pending",
      actual: `count=${gateRows?.length ?? 0} firstId=${gateRows?.[0]?.id ?? "—"} status=${gateRows?.[0]?.status ?? "—"}`,
      pass: exactlyOne,
    });

    // RLS visibility oracle: both personas can read the gate row (positive control
    // proving the gate exists for both, so the section split is the only variable).
    const memberSb = await asUser(byKey("member1"));
    const owner2Sb = await asUser(byKey("owner2"));
    const { data: mView } = await memberSb.from("handoff").select("id, status").eq("id", handoffId).maybeSingle();
    const { data: oView } = await owner2Sb.from("handoff").select("id, status").eq("id", handoffId).maybeSingle();
    backend(r, {
      query: `member1 & owner2 (user-scoped) can read handoff ${handoffId}`,
      mode: "user-scoped",
      expected: "both see the row, status pending",
      actual: `member1=${mView ? mView.status : "null"} owner2=${oView ? oView.status : "null"}`,
      pass: mView?.status === "pending" && oView?.status === "pending",
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w6_error"));
  } finally {
    await ctx.close();
    await ctx2.close();
  }
  return finish(r, bucket);
}
