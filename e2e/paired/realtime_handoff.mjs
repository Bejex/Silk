// PAIRED — realtime hand-off + approval gate (two live contexts).
//
// owner1 (Engineering boss) creates an Eng→Security APPROVAL gate on the ZZTEST scaffold
// project; owner2 (Security boss) has /handoffs open and must see it propagate live, then
// approve it through the real UI. Security is the TARGET dept so the gate is INCOMING for
// owner2 ("Waiting on us") and actionable (canAct = kind 'approval' && status pending).
//
// 1) ctxA/owner1 creates the pending gate. We use asUser(owner1) INSERT (not the composer):
//    the HandoffComposer only sets project_id when a task is linked, but the scenario needs
//    project_id = scaffold().project.id exactly, and the RLS insert path is the create-as-owner1
//    path (handoff_insert allows a FROM-dept boss). Allowed by the spec's "else asUser insert".
// 2) pollUntil ctxB's /handoffs UI renders the new title within ~15s — proves live propagation.
// 3) owner2 opens it and clicks Approve (.det-actions .btn-approve → confirm in the .composer).
//    Assert service(): handoff.status='approved', resolved_by = owner2 profile id, and a
//    handoff_message system row (is_system true) exists for this handoff.
//
// PASS = owner2 saw it live AND the approval persisted (status + resolver + system message).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "realtime_handoff", phase: 4, account: "owner2" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const title = tag("rt-gate");
  const owner2Id = profileId("owner2@silk.test");
  let handoffId = null;

  const ctxA = await contextFor(browser, "owner1");
  const ctxB = await contextFor(browser, "owner2");
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  attachRecorders(pageA, bucket);
  attachRecorders(pageB, bucket);

  try {
    // owner2 (Security boss) parks on the Hand-off Inbox FIRST so realtime/refetch can deliver
    // the not-yet-created gate live. Security already has seeded incoming pending approvals, so the
    // baseline list is non-empty. We must let useHandoffs FULLY SETTLE before owner1 inserts —
    // otherwise an in-flight initial fetch completing AFTER the insert would include the new row and
    // masquerade as live propagation. Wait for >=1 row, then require the count to hold steady across
    // ~2.5s (no in-flight query) and snapshot that as the baseline.
    await gotoApp(pageB, "/handoffs");
    await pageB.waitForSelector(".scr-handoff .hi-tabs", { timeout: 20000 });
    await pageB.waitForSelector(".scr-handoff .hi-rows .hreq", { timeout: 20000 });
    let baseline = await pageB.locator(".scr-handoff .hi-rows .hreq").count();
    for (let i = 0; i < 6; i++) {
      await pageB.waitForTimeout(500);
      const n = await pageB.locator(".scr-handoff .hi-rows .hreq").count();
      if (n !== baseline) {
        baseline = n;
        i = 0; // count changed → query still settling; restart the stability window
      }
    }
    step(r, "owner2 has Hand-off Inbox open + settled baseline (default 'Waiting on us')", baseline > 0 ? "pass" : "fail",
      `active="${(await pageB.locator(".scr-handoff .hi-tab.active").first().textContent())?.trim()}" baselineRows=${baseline}`);

    // --- (1) owner1 creates the Eng→Security pending approval gate. ---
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
        note: tag("please sign off"),
        created_by: profileId("owner1@silk.test"),
      })
      .select("id, status")
      .single();

    if (insErr || !ins?.id) {
      step(r, "owner1 creates Eng→Security approval gate", "fail", insErr?.message ?? "no row returned",
        await shot(pageB, "realtime_handoff_create_fail"));
      return finish(r, bucket);
    }
    handoffId = ins.id;
    record("handoff", handoffId, { tag: title });
    created(r, "handoff", handoffId, title);
    step(r, "owner1 creates Eng→Security pending approval gate", "pass",
      `handoff=${handoffId} status=${ins.status}`);

    // Backend ground truth: the gate landed pending, unresolved.
    const { data: fresh } = await service()
      .from("handoff")
      .select("status, resolved_by, kind, to_department_id, from_department_id")
      .eq("id", handoffId)
      .single();
    backend(r, {
      query: `select status,resolved_by,kind from handoff where id=${handoffId}`,
      mode: "service-role",
      expected: "kind=approval status=pending resolved_by=null Eng→Security",
      actual: `kind=${fresh?.kind} status=${fresh?.status} resolved_by=${fresh?.resolved_by ?? "null"} to=${fresh?.to_department_id}`,
      pass:
        fresh?.kind === "approval" &&
        fresh?.status === "pending" &&
        !fresh?.resolved_by &&
        fresh?.to_department_id === sc.secDept &&
        fresh?.from_department_id === sc.engDept,
    });

    // owner1 (the FROM-dept boss) sees it as OUTGOING after a fresh load — screenshot evidence that
    // the second live context is genuinely a different, independent session.
    await gotoApp(pageA, "/handoffs");
    await pageA.waitForSelector(".scr-handoff .hi-tabs", { timeout: 20000 });
    await pageA
      .waitForFunction(() => !/Loading requests/.test(document.querySelector(".hi-rows")?.textContent || ""), null, { timeout: 20000 })
      .catch(() => {});
    await pageA.locator(".hi-tabs .hi-tab", { hasText: "Waiting on others" }).click();
    await pageA.locator(".hreq .hreq-title", { hasText: title }).first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
    const ownerSeesOutgoing = (await pageA.locator(".hreq .hreq-title", { hasText: title }).count()) > 0;
    step(r, "owner1 sees the gate as outgoing ('Waiting on others') after fresh load", ownerSeesOutgoing ? "pass" : "fail",
      `rows=${await pageA.locator(".hreq .hreq-title", { hasText: title }).count()}`);
    r.evidence.screenshots.push(await shot(pageA, "realtime_handoff_owner1_outgoing"));

    // --- (2) owner2's ALREADY-OPEN, SETTLED inbox must surface the new gate LIVE. ---
    // It is INCOMING for Security → "Waiting on us" (the default active tab). The new row must both
    // (a) match the title AND (b) push the row count above the settled baseline. Poll for ~15s.
    const seenLive = await pollUntil(
      async () => ({
        titled: await pageB.locator(".scr-handoff .hi-rows .hreq .hreq-title", { hasText: title }).count(),
        total: await pageB.locator(".scr-handoff .hi-rows .hreq").count(),
      }),
      (s) => s.titled > 0 && s.total > baseline,
      { timeout: 15000, interval: 500, label: "owner2 sees new gate live" },
    ).then(
      () => true,
      () => false,
    );
    r.evidence.screenshots.push(await shot(pageB, "realtime_handoff_owner2_live"));
    const liveTotal = await pageB.locator(".scr-handoff .hi-rows .hreq").count();
    step(r, "owner2's open inbox shows the new gate live (<=15s)", seenLive ? "pass" : "fail",
      seenLive
        ? `row appeared without manual reload (baseline=${baseline} now=${liveTotal})`
        : `BUG: gate never propagated to owner2's already-open inbox — no realtime/refetch for handoff (baseline=${baseline} still=${liveTotal})`);

    // Distinguish a real product gap from a test-author timing mistake: a FRESH load of the same
    // page must show the row (proving RLS + query work and only LIVE propagation is missing).
    await gotoApp(pageB, "/handoffs");
    await pageB.waitForSelector(".scr-handoff .hi-tabs", { timeout: 20000 });
    await pageB
      .waitForFunction(() => !/Loading requests/.test(document.querySelector(".hi-rows")?.textContent || ""), null, { timeout: 20000 })
      .catch(() => {});
    await pageB.locator(".scr-handoff .hi-rows .hreq .hreq-title", { hasText: title }).first().waitFor({ state: "visible", timeout: 20000 });
    const seenAfterReload = (await pageB.locator(".scr-handoff .hi-rows .hreq .hreq-title", { hasText: title }).count()) > 0;
    step(r, "owner2 sees the gate after a manual reload (rules out test error)", seenAfterReload ? "pass" : "fail",
      `rows after reload=${await pageB.locator(".scr-handoff .hi-rows .hreq .hreq-title", { hasText: title }).count()}`);

    // --- (3) owner2 opens it and approves through the UI. ---
    await pageB.locator(".scr-handoff .hi-rows .hreq", { hasText: title }).first().click();
    await pageB.waitForSelector(".scr-handoff .hreq.sel", { timeout: 10000 });
    await pageB.waitForSelector(".scr-handoff .hi-detail .det .det-title", { timeout: 10000 });
    const detTitle = (await pageB.locator(".scr-handoff .hi-detail .det-title").first().textContent())?.trim();
    step(r, "owner2 opens the gate detail", detTitle === title ? "pass" : "fail", `det-title="${detTitle}"`);

    // Detail must be actionable for owner2 (target = Security, owner2 = boss).
    await pageB.waitForSelector(".scr-handoff .det-actions .act-btns .btn-approve", { timeout: 10000 });
    // Click the action-row Approve → opens the .composer with a "Confirm approval" button.
    await pageB.locator(".scr-handoff .det-actions .act-btns .btn-approve").first().click();
    await pageB.waitForSelector(".scr-handoff .composer.show.approve", { timeout: 10000 });
    // Confirm: the composer's own .btn-approve ("Confirm approval"). Note works without a note.
    await pageB.locator(".scr-handoff .composer.show.approve .btn-approve").click();

    // Wait until the resolution persists (the RPC writes status + resolved_by + system message).
    const persisted = await pollUntil(
      async () => {
        const { data } = await service()
          .from("handoff")
          .select("status, resolved_by, resolved_at")
          .eq("id", handoffId)
          .single();
        return data;
      },
      (d) => d?.status === "approved",
      { timeout: 15000, interval: 500, label: "handoff approved persists" },
    ).catch((e) => ({ _err: e?.message }));

    backend(r, {
      query: `select status,resolved_by from handoff where id=${handoffId} (after owner2 Approve)`,
      mode: "service-role",
      expected: `status='approved', resolved_by=owner2 (${owner2Id})`,
      actual: `status=${persisted?.status} resolved_by=${persisted?.resolved_by ?? "null"}`,
      pass: persisted?.status === "approved" && persisted?.resolved_by === owner2Id,
    });
    step(r, "approval persisted via UI (status=approved, resolver=owner2)",
      persisted?.status === "approved" && persisted?.resolved_by === owner2Id ? "pass" : "fail",
      `status=${persisted?.status} resolved_by=${persisted?.resolved_by ?? "null"}`);

    // A system handoff_message row (is_system true) must have been written by resolve_handoff.
    const { data: sysMsgs, error: msgErr } = await service()
      .from("handoff_message")
      .select("id, is_system, system_kind, author_id")
      .eq("handoff_id", handoffId)
      .eq("is_system", true);
    const sysApprove = (sysMsgs ?? []).find((m) => m.system_kind === "approve");
    backend(r, {
      query: `select handoff_message where handoff_id=${handoffId} and is_system`,
      mode: "service-role",
      expected: "an is_system row exists (system_kind='approve', author=owner2)",
      actual: `sys_count=${sysMsgs?.length ?? 0} approveRow=${sysApprove ? `kind=${sysApprove.system_kind} author=${sysApprove.author_id}` : "none"}${msgErr ? ` err=${msgErr.message}` : ""}`,
      pass: !msgErr && (sysMsgs?.length ?? 0) > 0 && !!sysApprove && sysApprove.author_id === owner2Id,
    });
    if (sysApprove?.id) record("handoff_message", sysApprove.id, { tag: title });

    // RLS sanity: owner2 (target boss, same org) can read the now-approved gate.
    const owner2Sb = await asUser(byKey("owner2"));
    const { data: owner2View } = await owner2Sb.from("handoff").select("id, status").eq("id", handoffId).maybeSingle();
    backend(r, {
      query: `owner2 (user) select handoff ${handoffId} after approval`,
      mode: "user-scoped",
      expected: "owner2 reads the row, status='approved'",
      actual: `${owner2View ? owner2View.status : "null"}`,
      pass: !!owner2View && owner2View.status === "approved",
    });

    // UI confirmation: after resolve_handoff, useResolveHandoff invalidates ["handoffs"] and the
    // detail re-renders to the "You approved this gate" banner. Wait for that definitive indicator
    // (the action buttons are gone, the resolved banner is shown) before asserting — no race.
    const approvedBanner = await pageB
      .waitForSelector(".scr-handoff .resolved-banner.approved", { timeout: 10000, state: "visible" })
      .then(() => true, () => false);
    // Also confirm the resolution system line landed in the thread.
    const sysLine = await pageB
      .locator(".scr-handoff .hi-detail .thread .msg.system.approved .sys-line")
      .first()
      .isVisible()
      .catch(() => false);
    r.evidence.screenshots.push(await shot(pageB, "realtime_handoff_owner2_approved"));
    step(r, "owner2's UI reflects approved state (resolved banner + system line)",
      approvedBanner ? "pass" : "fail",
      `resolvedBanner=${approvedBanner} systemLine=${sysLine}`);
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(pageB, "realtime_handoff_error"));
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
  return finish(r, bucket);
}
