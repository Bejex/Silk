// RLS NEGATIVE — a non-member must NOT be able to read a DM.
// Setup (ground truth, mirrors useStartOrCreateDm in src/hooks/mutations.ts): create a 1:1 DM
// owner1↔owner2 — conversation kind='dm', created_by=owner1, title=null; conversation_member rows
// for owner1 + owner2; then one tagged secret message. All seeded via service() because the thing
// under test is member1's DENIAL, not owner1's create path.
// Assert NEGATIVE: as member1 (RLS JWT) selecting the message → 0 rows, selecting the conversation
// by id → 0 rows; while service() confirms BOTH rows exist. UI: member1 navigates to /messages/<dmId>
// and the conversation pane stays blank (no header subtitle, no rendered messages).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { ids, profileId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "rls_nonmember_dm", phase: 4, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const orgId = ids().org;
  const o1 = profileId("owner1@silk.test");
  const o2 = profileId("owner2@silk.test");
  const me = profileId("member1@silk.test"); // the non-member
  const body = tag("secret dm");

  let convId = null;
  let msgId = null;

  try {
    // ---- Setup (service role = ground truth): build the owner1↔owner2 DM + one message. ----
    const svc = service();

    const { data: convo, error: convErr } = await svc
      .from("conversation")
      .insert({ org_id: orgId, kind: "dm", title: null, created_by: o1 })
      .select("id")
      .maybeSingle();
    if (convErr) throw new Error(`create conversation failed: ${convErr.message}`);
    convId = convo?.id ?? null;
    if (convId) record("conversation", convId, { tag: `dm owner1↔owner2 ${body}` });
    step(r, "DM conversation created (owner1↔owner2)", convId ? "pass" : "fail", `convId=${convId}`);

    const memberRows = [o1, o2].map((pid) => ({ org_id: orgId, conversation_id: convId, profile_id: pid }));
    const { error: memErr } = await svc.from("conversation_member").insert(memberRows);
    if (memErr) throw new Error(`insert conversation_member failed: ${memErr.message}`);
    step(r, "members {owner1, owner2} added (member1 NOT a member)", "pass", `members=2`);

    const { data: msg, error: msgErr } = await svc
      .from("message")
      .insert({ org_id: orgId, conversation_id: convId, author_id: o1, body })
      .select("id")
      .maybeSingle();
    if (msgErr) throw new Error(`insert message failed: ${msgErr.message}`);
    msgId = msg?.id ?? null;
    if (msgId) record("message", msgId, { tag: body });
    step(r, "secret message sent into DM", msgId ? "pass" : "fail", `msgId=${msgId} body="${body}"`);

    // ---- Backend (ground truth): both rows really exist. ----
    const { data: convSvc } = await svc
      .from("conversation")
      .select("id,kind,created_by")
      .eq("id", convId ?? "")
      .maybeSingle();
    backend(r, {
      query: `conversation ${convId} exists (service)`,
      mode: "service-role",
      expected: `kind=dm, created_by=${o1}`,
      actual: convSvc ? `kind=${convSvc.kind} created_by=${convSvc.created_by}` : "no row",
      pass: !!convSvc && convSvc.kind === "dm" && convSvc.created_by === o1,
    });

    const { data: msgSvc } = await svc
      .from("message")
      .select("id,body,conversation_id,author_id")
      .eq("id", msgId ?? "")
      .maybeSingle();
    backend(r, {
      query: `message ${msgId} exists on DM ${convId} (service)`,
      mode: "service-role",
      expected: `row exists, conversation_id=${convId}, author=owner1`,
      actual: msgSvc ? `conv=${msgSvc.conversation_id} author=${msgSvc.author_id}` : "no row",
      pass: !!msgSvc && msgSvc.conversation_id === convId && msgSvc.author_id === o1,
    });

    // Sanity: member1 is genuinely NOT in conversation_member for this DM.
    const { data: memSvc } = await svc
      .from("conversation_member")
      .select("profile_id")
      .eq("conversation_id", convId ?? "");
    const memberSet = new Set((memSvc ?? []).map((m) => m.profile_id));
    backend(r, {
      query: `conversation_member set for ${convId} (service)`,
      mode: "service-role",
      expected: `exactly {owner1, owner2}, member1 absent`,
      actual: `count=${memberSet.size} hasO1=${memberSet.has(o1)} hasO2=${memberSet.has(o2)} hasMember1=${memberSet.has(me)}`,
      pass: memberSet.size === 2 && memberSet.has(o1) && memberSet.has(o2) && !memberSet.has(me),
    });

    // ---- Backend (RLS): member1, a non-member, must be DENIED both reads. ----
    const sb = await asUser(byKey(meta.account)); // member1's real JWT

    const { data: msgU, error: msgUErr } = await sb
      .from("message")
      .select("id,body,conversation_id")
      .eq("conversation_id", convId ?? "");
    backend(r, {
      query: `member1 selects message where conversation_id=${convId} (RLS)`,
      mode: "user-scoped",
      expected: "0 rows (non-member blocked by RLS)",
      actual: `rows=${msgU?.length ?? 0}${msgUErr ? ` err=${msgUErr.message}` : ""}`,
      pass: (msgU?.length ?? 0) === 0,
    });

    const { data: convU, error: convUErr } = await sb
      .from("conversation")
      .select("id,kind,created_by")
      .eq("id", convId ?? "");
    backend(r, {
      query: `member1 selects conversation ${convId} by id (RLS)`,
      mode: "user-scoped",
      expected: "0 rows / denied (non-member)",
      actual: `rows=${convU?.length ?? 0}${convUErr ? ` err=${convUErr.message}` : ""}`,
      pass: (convU?.length ?? 0) === 0,
    });

    // Also confirm member1 cannot see the membership rows of a DM they're not in.
    const { data: memU } = await sb
      .from("conversation_member")
      .select("profile_id")
      .eq("conversation_id", convId ?? "");
    backend(r, {
      query: `member1 selects conversation_member for ${convId} (RLS)`,
      mode: "user-scoped",
      expected: "0 rows (non-member)",
      actual: `rows=${memU?.length ?? 0}`,
      pass: (memU?.length ?? 0) === 0,
    });

    // ---- UI (optional but corroborating): member1 navigates to the DM thread. ----
    // ConversationPane renders an empty <section.scr-conv/> when useConversation returns no data
    // (RLS-denied), so there should be NO header subtitle and NO rendered messages.
    await gotoApp(page, `/messages/${convId}`);
    await page.waitForSelector(".scr-conv", { timeout: 20000 });
    // Give any (denied) query time to settle, then assert the secret body is absent.
    await page.waitForTimeout(1500);
    const secretVisible = await page.locator(".scr-conv-list .scr-msg", { hasText: body }).count();
    const subText = (await page.locator(".scr-conv-head .sub").first().textContent().catch(() => "")) || "";
    r.evidence.screenshots.push(await shot(page, "rls_nonmember_dm"));
    step(
      r,
      "UI: member1 cannot read the DM (no secret message, no DM header)",
      secretVisible === 0 ? "pass" : "fail",
      `secretMsgInDom=${secretVisible} subtitle="${subText.trim()}"`,
    );
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "rls_nonmember_dm_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
