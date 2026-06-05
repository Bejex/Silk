// handoff_reject — owner2 (Security owner) rejects an incoming approval gate via the UI.
// Setup (service-role): owner1 inserts a NEW pending 'approval' hand-off Eng->Security on the
// ZZTEST scaffold project, tagged + recorded. Then owner2 opens /handoffs, selects THAT row,
// clicks Reject, fills the required note, confirms. Asserts (service ground-truth): status=rejected,
// resolved_by=owner2, and a system handoff_message with system_kind 'reject'. Operates only on our row.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { service, asUser } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { profileId, deptId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "handoff_reject", phase: 2, account: "owner2" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  const sc = scaffold();
  const gateTitle = tag("reject-gate");
  const rejectNote = tag("rejecting");
  const owner1Id = profileId("owner1@silk.test");
  const owner2Id = profileId("owner2@silk.test");
  const engDept = deptId("Engineering");
  const secDept = deptId("Security");

  // ---- Setup: owner1 creates a NEW pending approval gate Eng -> Security (service-role insert). ----
  let handoffId;
  try {
    const { data: proj } = await service().from("project").select("org_id").eq("id", sc.project.id).single();
    const { data: ins, error: insErr } = await service()
      .from("handoff")
      .insert({
        org_id: proj.org_id,
        project_id: sc.project.id,
        from_department_id: engDept,
        to_department_id: secDept,
        kind: "approval",
        status: "pending",
        title: gateTitle,
        note: tag("please review this gate"),
        created_by: owner1Id,
      })
      .select("id")
      .single();
    if (insErr) throw new Error(`handoff insert failed: ${insErr.message}`);
    handoffId = ins.id;
    record("handoff", handoffId, { tag: gateTitle });
    created(r, "handoff", handoffId, gateTitle);
    step(r, "setup: owner1 created pending Eng->Security approval gate", "pass", `handoff=${handoffId}`);
  } catch (e) {
    step(r, "setup: create hand-off", "fail", e?.message);
    return finish(r, bucket);
  }

  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);
  try {
    await gotoApp(page, "/handoffs");
    // Inbox hydrates then loads via TanStack Query (shows "Loading requests…").
    await page.waitForSelector(".scr-handoff .hi-rows", { timeout: 20000 });
    await page.waitForFunction(
      () => !/Loading requests/.test(document.querySelector(".hi-rows")?.textContent || ""),
      null,
      { timeout: 20000 },
    ).catch(() => {});

    // Default tab is "in" (Waiting on us). Our gate is incoming for owner2 (to_department = Security).
    // Find the exact row by its tagged title and open it.
    const rowSel = `.hreq:has(.hreq-title:text-is("${gateTitle}"))`;
    await page.waitForSelector(rowSel, { timeout: 20000 });
    await page.locator(rowSel).first().click();
    // Detail panel renders for the selected handoff; confirm via title.
    await page.waitForFunction(
      (t) => (document.querySelector(".det .det-title")?.textContent || "").trim() === t,
      gateTitle,
      { timeout: 10000 },
    );
    step(r, "owner2 opened the incoming gate in detail panel", "pass", gateTitle);

    // Reject affordance is present (incoming + approval + pending).
    const rejectBtn = page.locator(".det-actions .act-btns .btn.btn-danger");
    await rejectBtn.waitFor({ state: "visible", timeout: 10000 });
    await rejectBtn.click();

    // Composer appears with a required textarea; fill the note then confirm.
    const composer = page.locator(".composer.show.reject");
    await composer.waitFor({ state: "visible", timeout: 10000 });
    await composer.locator("textarea").fill(rejectNote);
    step(r, "reject composer opened + note entered", "pass", rejectNote);

    await composer.locator(".composer-foot .btn.btn-danger").click();

    // After resolve, the gate is no longer pending; the detail flips to the resolved banner.
    await page.waitForSelector(".resolved-banner.rejected", { timeout: 15000 });
    step(r, "UI shows rejected resolved banner", "pass");
    r.evidence.screenshots.push(await shot(page, "handoff_reject"));

    // ---- Backend ground truth: status + resolver. ----
    const { data: h } = await pollUntil(
      async () => await service().from("handoff").select("status,resolved_by").eq("id", handoffId).single(),
      (res) => res?.data?.status === "rejected",
      { timeout: 10000, interval: 400, label: "handoff rejected" },
    ).catch(async () => ({ data: (await service().from("handoff").select("status,resolved_by").eq("id", handoffId).single()).data }));

    backend(r, {
      query: `handoff(${handoffId}).status`,
      mode: "service-role",
      expected: "rejected",
      actual: h?.status,
      pass: h?.status === "rejected",
    });
    backend(r, {
      query: `handoff(${handoffId}).resolved_by`,
      mode: "service-role",
      expected: `owner2 (${owner2Id})`,
      actual: String(h?.resolved_by),
      pass: h?.resolved_by === owner2Id,
    });

    // ---- Backend ground truth: a system handoff_message with system_kind 'reject'. ----
    const { data: msgs } = await service()
      .from("handoff_message")
      .select("id,is_system,system_kind,body,author_id")
      .eq("handoff_id", handoffId)
      .eq("is_system", true)
      .eq("system_kind", "reject");
    const sysMsg = (msgs ?? [])[0];
    if (sysMsg) record("handoff_message", sysMsg.id, { tag: gateTitle });
    backend(r, {
      query: `handoff_message system row (is_system, system_kind='reject') for handoff ${handoffId}`,
      mode: "service-role",
      expected: "1 system reject message authored by owner2 carrying the note",
      actual: `count=${msgs?.length ?? 0} author=${sysMsg?.author_id ?? "—"} body=${sysMsg?.body ?? "—"}`,
      pass: (msgs?.length ?? 0) === 1 && sysMsg?.author_id === owner2Id && sysMsg?.body === rejectNote,
    });

    // ---- RLS oracle: owner2 (target-dept boss) can see the rejected gate as a real user. ----
    const sb = await asUser(byKey(meta.account));
    const { data: hUser } = await sb.from("handoff").select("status").eq("id", handoffId).single();
    backend(r, {
      query: `handoff(${handoffId}).status — owner2 (user-scoped)`,
      mode: "user-scoped",
      expected: "rejected (visible to target-dept boss)",
      actual: String(hUser?.status),
      pass: hUser?.status === "rejected",
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "handoff_reject_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
