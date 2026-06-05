// Direct message as member1: open /messages, open the New message popover, search for
// member2 and click their row to start a DM, then send a tagged message.
//
// FINDING (real app bug): the New message popover closes the instant you click a person row,
// so a person can never be selected and no DM can be started through the UI. The popover's
// "close on outside click" listener (document-level click) fires even for clicks INSIDE the
// popover; the `e.stopPropagation()` on the .scr-newmsg wrapper does not block a native
// document listener across React 18's synthetic-event boundary. Reproduced with a realistic
// physical mouse click (move→down→up). This scenario records that failure with evidence and
// confirms via the backend that the intended DM was never created.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "messages_dm", phase: 4, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const me = profileId("member1@silk.test");
  const peer = profileId("member2@silk.test");
  const body = tag("dm hello");

  // Snapshot member1's existing DM conversation ids up front, so we can prove the UI did/didn't
  // create a NEW dm with member2 this run (never touching seeded rows).
  async function member1DmPeers() {
    // conversation ids member1 belongs to that are kind='dm'
    const { data: myMem } = await service()
      .from("conversation_member")
      .select("conversation_id")
      .eq("profile_id", me);
    const ids = (myMem ?? []).map((m) => m.conversation_id);
    if (!ids.length) return new Set();
    const { data: convs } = await service()
      .from("conversation")
      .select("id,kind")
      .in("id", ids)
      .eq("kind", "dm");
    const dmIds = (convs ?? []).map((c) => c.id);
    if (!dmIds.length) return new Set();
    const { data: rows } = await service()
      .from("conversation_member")
      .select("conversation_id,profile_id")
      .in("conversation_id", dmIds);
    // map conv -> set of peers (excluding me)
    const set = new Set();
    for (const row of rows ?? []) if (row.profile_id !== me) set.add(`${row.conversation_id}:${row.profile_id}`);
    return set;
  }
  const dmBefore = await member1DmPeers();

  try {
    await gotoApp(page, "/messages");

    // Messages surface mounts (left rail + New message button).
    await page.waitForSelector(".scr-msgs .scr-rail-head", { timeout: 20000 });
    const newBtn = page.locator(".scr-newmsg button.btn-primary", { hasText: "New message" });
    await newBtn.waitFor({ state: "visible", timeout: 20000 });
    step(r, "messages page + New message affordance load", "pass", `me=${me} peer=${peer}`);

    // Open the New message popover. A document-level "close on outside click" listener can race
    // the opening click, so retry the toggle until the dialog stays visible.
    const popover = page.locator(".scr-newpop[role=dialog]");
    await pollUntil(
      async () => {
        if (await popover.isVisible().catch(() => false)) return true;
        await newBtn.click();
        await page.waitForTimeout(250);
        return await popover.isVisible().catch(() => false);
      },
      (v) => v === true,
      { timeout: 10000, interval: 100, label: "new-message popover visible" },
    );
    step(r, "New message popover opens", "pass");

    // Search for member2 (filters full_name+email; "member2" narrows to exactly that row).
    const search = page.locator(".scr-newpop input[aria-label='Search people']");
    await search.waitFor({ state: "visible", timeout: 10000 });
    await search.fill("member2");
    await pollUntil(
      async () => await page.locator(".scr-newpop .scr-np-list .scr-pick").count(),
      (n) => n >= 1,
      { timeout: 8000, interval: 150, label: "member2 in picker" },
    );
    const pickCount = await page.locator(".scr-newpop .scr-np-list .scr-pick").count();
    step(r, "search narrows roster to member2", pickCount === 1 ? "pass" : "fail", `picks=${pickCount}`);

    // Click member2's row to select them for the DM (a realistic physical click).
    const pick = page.locator(".scr-newpop .scr-np-list .scr-pick").first();
    const pbox = await pick.boundingBox();
    await page.mouse.move(pbox.x + pbox.width / 2, pbox.y + pbox.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(150);

    // EXPECTED: a chip + footer hint "1 person · direct message", with the Start button enabled.
    // ACTUAL (bug): the popover closes the instant the row is clicked, so nothing is selected.
    const popStillOpen = await popover.isVisible().catch(() => false);
    const chips = await page.locator(".scr-newpop .scr-chip").count();
    const hint = (await page.locator(".scr-newpop .scr-np-foot .hint").textContent().catch(() => ""))?.trim();
    const selectionWorked = popStillOpen && chips === 1 && /direct message/i.test(hint || "");
    step(
      r,
      "selecting member2 keeps popover open and registers the pick",
      selectionWorked ? "pass" : "fail",
      `popOpen=${popStillOpen} chips=${chips} hint="${hint ?? ""}"`,
      await shot(page, "messages_dm_picker_closed"),
    );

    // Try to finish the DM (only possible if the selection survived).
    let convId = null;
    if (selectionWorked) {
      await page.locator(".scr-newpop .scr-np-foot button.btn-primary", { hasText: "Start" }).click();
      await page.waitForURL(/\/messages\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
      convId = page.url().match(/\/messages\/([0-9a-f-]{36})/)?.[1] ?? null;
      step(r, "DM created and navigated to conversation", convId ? "pass" : "fail", `convId=${convId}`);

      await page.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 20000 });
      const ta = page.locator(".scr-conv .scr-composer textarea[data-composer]");
      await ta.click();
      await ta.fill(body);
      const sendBtn = page.locator(".scr-conv .scr-composer button[data-send]");
      await pollUntil(async () => await sendBtn.isEnabled(), (v) => v === true, { timeout: 5000, interval: 100, label: "send enabled" });
      await sendBtn.click();
      await pollUntil(async () => await ta.inputValue(), (v) => v === "", { timeout: 5000, interval: 100, label: "composer cleared" }).catch(() => {});
      const msgLoc = page.locator(".scr-conv-list .scr-msg", { hasText: body });
      await msgLoc.first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
      const uiCount = await msgLoc.count();
      step(r, "sent DM renders in thread", uiCount > 0 ? "pass" : "fail", `matches=${uiCount} body="${body}"`);
      r.evidence.screenshots.push(await shot(page, "messages_dm_sent"));
    }

    // Backend (ground truth): the conversation row, if the UI created one.
    let convRow = null;
    if (convId) {
      const { data } = await service().from("conversation").select("id,kind,created_by").eq("id", convId).maybeSingle();
      convRow = data ?? null;
      if (convRow) record("conversation", convRow.id, { tag: `dm member1↔member2 ${body}` });
    }
    backend(r, {
      query: `UI-created DM conversation kind='dm' created_by=member1`,
      mode: "service-role",
      expected: `a new dm created_by=${me} exists (UI completed the flow)`,
      actual: convRow ? `kind=${convRow.kind} created_by=${convRow.created_by}` : "no conversation created by UI",
      pass: !!convRow && convRow.kind === "dm" && convRow.created_by === me,
    });

    // Backend (ground truth): the tagged message row bound to the new DM, if any.
    let msgRow = null;
    if (convId) {
      await pollUntil(
        async () => {
          const { data } = await service()
            .from("message")
            .select("id,body,conversation_id,author_id,deleted_at")
            .eq("conversation_id", convId)
            .eq("body", body);
          msgRow = data?.[0] ?? null;
          return msgRow;
        },
        (v) => !!v,
        { timeout: 15000, interval: 500, label: "message row persisted" },
      ).catch(() => {});
      if (msgRow) record("message", msgRow.id, { tag: body });
    }
    backend(r, {
      query: `message body="${body}" on the new DM (service)`,
      mode: "service-role",
      expected: `row exists, author=member1, not deleted`,
      actual: msgRow ? `id=${msgRow.id} author=${msgRow.author_id} deleted=${msgRow.deleted_at ?? "null"}` : "no message",
      pass: !!msgRow && msgRow.author_id === me && msgRow.deleted_at == null,
    });

    // Backend (RLS): member1 reads the message back via their JWT (only if it exists).
    const sb = await asUser(byKey(meta.account));
    const { data: msgU } = convId
      ? await sb.from("message").select("id").eq("conversation_id", convId).eq("body", body)
      : { data: [] };
    backend(r, {
      query: `member1 can read own DM message via RLS`,
      mode: "user-scoped",
      expected: "member1 sees the sent DM message",
      actual: `visible=${msgU?.length ?? 0}`,
      pass: (msgU?.length ?? 0) === 1 && msgU?.[0]?.id === msgRow?.id,
    });

    // Sanity: confirm no NEW member1↔member2 DM appeared as a side effect (proves the UI flow
    // truly did not create the intended conversation when the popover closed early).
    const dmAfter = await member1DmPeers();
    const newPeerEdges = [...dmAfter].filter((k) => !dmBefore.has(k) && k.endsWith(`:${peer}`));
    backend(r, {
      query: `new member1↔member2 DM created this run? (service diff)`,
      mode: "service-role",
      expected: "intended: exactly one new DM with member2",
      actual: `newEdgesWithMember2=${newPeerEdges.length}`,
      pass: newPeerEdges.length === 1,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "messages_dm_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
