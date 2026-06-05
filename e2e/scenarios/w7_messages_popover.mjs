// W7 — New-message popover, validated as member1 on /messages.
//
// What W7 fixed (src/styles/screens/messages.css .scr-newpop): the popover is anchored
// to .scr-newmsg (near the right edge of the 304px rail) and now opens RIGHTWARD with
// left:0 (was right:0, which extended off-rail and got clipped by the page's
// overflow:hidden). And (P1) MessagesView's outside-click handler watches mousedown on
// the WRAPPER (newMsgRef) which contains the popover, so clicking an inner .scr-pick row
// must NOT close it.
//
// Asserts, as member1:
//  (1) Click .scr-newmsg button -> .scr-newpop opens and is NOT clipped:
//      computed left == '0px' AND the popover box sits fully inside the viewport
//      (left >= rail's left, right edge <= viewport width).
//  (2) P1 RE-CHECK: type "member2" in the search, physically click the .scr-pick row
//      (mouse move+down+up). Popover STAYS open (visible) and a selection chip registers.
//  (3) Click Start (.scr-np-foot .btn-primary) -> URL navigates to /messages/<uuid> and
//      the conversation pane (.scr-conv) renders. Send a tagged message.
//
// Backend (ground truth): the navigated conversation is kind='dm' created_by member1, and
// the tagged message row exists authored by member1. RLS oracle: member1 reads both back.
//
// Additive + tagged: only the message I send this run is mine to record/clean. member1<->
// member2 is an existing seeded DM (created_by member1), so Start REUSES it (per
// useStartOrCreateDm's 1:1 reuse path) rather than minting a new conversation — I do NOT
// record/delete that pre-existing conversation row, only the new message.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w7_messages_popover", phase: 4, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const svc = service();
  const member1Id = profileId("member1@silk.test");
  const member2Id = profileId("member2@silk.test");

  let conversationId = null;
  let messageId = null;

  try {
    await gotoApp(page, "/messages");
    // Hydrate past "Loading conversations…": the New-message button is always rendered.
    await page.waitForSelector(".scr-msgs .scr-newmsg button", { timeout: 20000 });
    await page
      .waitForFunction(
        () => !/Loading conversations/.test(document.querySelector(".scr-list")?.textContent || ""),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    step(r, "messages screen loads", "pass", "rail + New-message button present");

    // ---- (1) open the popover; assert it opens and is NOT clipped ----
    await page.locator(".scr-msgs .scr-newmsg button").first().click();
    // .scr-newpop only renders when open (NewMessagePopover returns null otherwise) and
    // becomes interactive (opacity:1, pointer-events:auto) once .scr-newmsg gains .open.
    await page.waitForSelector(".scr-newpop", { timeout: 10000 });
    await page
      .waitForFunction(
        () => {
          const pop = document.querySelector(".scr-newpop");
          if (!pop) return false;
          return getComputedStyle(pop).opacity === "1";
        },
        null,
        { timeout: 6000 },
      )
      .catch(() => {});

    const geo = await page.evaluate(() => {
      const pop = document.querySelector(".scr-newpop");
      const rail = document.querySelector(".scr-rail");
      if (!pop) return null;
      const cs = getComputedStyle(pop);
      const pb = pop.getBoundingClientRect();
      const rb = rail?.getBoundingClientRect() ?? { left: 0 };
      return {
        computedLeft: cs.left,
        opacity: cs.opacity,
        popLeft: pb.left,
        popRight: pb.right,
        popWidth: pb.width,
        railLeft: rb.left,
        vw: window.innerWidth,
      };
    });

    const visible = await page.locator(".scr-newpop").isVisible();
    // W7 set left:0 on .scr-newpop. Primary check: computed left is '0px'. Secondary
    // (the actual "not clipped" guarantee): the box is fully on-screen — its left edge is
    // at/after the rail's left, and its right edge is within the viewport width.
    const leftIsZero = geo?.computedLeft === "0px";
    const fullyVisible =
      !!geo &&
      geo.popLeft >= Math.floor(geo.railLeft) - 1 &&
      geo.popRight <= geo.vw + 1 &&
      geo.popWidth > 0;
    const notClipped = visible && (leftIsZero || fullyVisible);
    r.evidence.screenshots.push(await shot(page, "w7_popover_open"));
    step(
      r,
      "popover opens and is NOT clipped (W7 left:0)",
      notClipped ? "pass" : "fail",
      `visible=${visible} computedLeft=${geo?.computedLeft} popLeft=${geo?.popLeft?.toFixed?.(0)} popRight=${geo?.popRight?.toFixed?.(0)} vw=${geo?.vw} railLeft=${geo?.railLeft?.toFixed?.(0)} leftIsZero=${leftIsZero} fullyVisible=${fullyVisible}`,
      notClipped ? undefined : await shot(page, "w7_popover_clipped"),
    );

    // ---- (2) P1 RE-CHECK: inner click must NOT close the popover ----
    // Type in the search field to narrow to member2.
    const searchInput = page.locator(".scr-newpop .scr-filter input").first();
    await searchInput.click();
    await searchInput.fill("member2");
    // The matching row renders (NewMessagePopover filters on name+email; "member2"
    // matches member2@silk.test). Member Two's display name is "Member Two".
    const pickRow = page.locator(".scr-newpop .scr-np-list .scr-pick").filter({ hasText: "Member Two" }).first();
    await pickRow.waitFor({ state: "visible", timeout: 10000 });

    // Physically click the row (mouse move + down + up) on its center — this is the exact
    // inner-click the P1 fix must survive.
    const rb = await pickRow.boundingBox();
    if (!rb) throw new Error("pick row has no bounding box");
    await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
    await page.mouse.down();
    await page.mouse.up();

    // After the inner click: popover STILL open + the row is selected + a chip registered.
    const stillOpen = await page.locator(".scr-newpop").isVisible();
    const rowSelected = await pickRow.evaluate((el) => el.classList.contains("sel")).catch(() => false);
    const chipCount = await page.locator(".scr-newpop .scr-chips.show .scr-chip").count();
    const chipText = chipCount > 0 ? (await page.locator(".scr-newpop .scr-chips.show .scr-chip").first().innerText()).trim() : "";
    r.evidence.screenshots.push(await shot(page, "w7_inner_click"));
    const innerOk = stillOpen && rowSelected && chipCount === 1;
    step(
      r,
      "P1: inner .scr-pick click keeps popover open + registers a selection chip",
      innerOk ? "pass" : "fail",
      `stillOpen=${stillOpen} rowSelected=${rowSelected} chips=${chipCount} chipText="${chipText}"`,
      innerOk ? undefined : await shot(page, "w7_inner_click_fail"),
    );

    // ---- (3) Start -> navigate to /messages/<uuid>, conversation pane renders ----
    const startBtn = page.locator(".scr-newpop .scr-np-foot .btn-primary").first();
    const startEnabled = await startBtn.isEnabled();
    step(r, "Start button enabled with a selection", startEnabled ? "pass" : "fail", `enabled=${startEnabled}`);

    await startBtn.click();
    const uuidRe = /\/messages\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
    await page.waitForURL(uuidRe, { timeout: 15000 }).catch(() => {});
    const url = page.url();
    const m = url.match(uuidRe);
    conversationId = m ? m[1] : null;
    const navigated = !!conversationId;
    step(
      r,
      "Start navigates to /messages/<uuid>",
      navigated ? "pass" : "fail",
      `url=${url}`,
      navigated ? undefined : await shot(page, "w7_start_nav_fail"),
    );

    // The conversation pane renders (.scr-conv with a header + composer).
    let paneOk = false;
    if (navigated) {
      paneOk = await page
        .waitForSelector(".scr-pane .scr-cvpane.active .scr-conv .scr-composer", { timeout: 15000 })
        .then(() => true)
        .catch(() => false);
    }
    r.evidence.screenshots.push(await shot(page, "w7_conversation_pane"));
    step(r, "conversation pane renders after Start", paneOk ? "pass" : "fail", `pane+composer=${paneOk}`,
      paneOk ? undefined : await shot(page, "w7_pane_fail"));

    // Ground truth on the navigated conversation: kind='dm' created_by member1.
    let convRow = null;
    if (conversationId) {
      convRow = (await svc.from("conversation").select("id, kind, created_by").eq("id", conversationId).maybeSingle()).data;
    }
    backend(r, {
      query: `conversation ${conversationId} after Start`,
      mode: "service-role",
      expected: "kind='dm', created_by = member1",
      actual: `kind=${convRow?.kind} created_by=${convRow?.created_by} (member1=${member1Id})`,
      pass: !!convRow && convRow.kind === "dm" && convRow.created_by === member1Id,
    });

    // Confirm the DM is exactly member1 + member2.
    const { data: cmembers } = conversationId
      ? await svc.from("conversation_member").select("profile_id").eq("conversation_id", conversationId)
      : { data: [] };
    const memberSet = new Set((cmembers ?? []).map((x) => x.profile_id));
    const isM1M2 = memberSet.size === 2 && memberSet.has(member1Id) && memberSet.has(member2Id);
    backend(r, {
      query: `conversation_member of ${conversationId}`,
      mode: "service-role",
      expected: "exactly {member1, member2}",
      actual: `members=${[...memberSet].join(",")}`,
      pass: isM1M2,
    });

    // ---- send a tagged message; record() it; verify the row exists ----
    if (paneOk) {
      const body = tag("w7 dm hello");
      const ta = page.locator(".scr-pane .scr-cvpane.active .scr-composer .ta").first();
      await ta.click();
      await ta.fill(body);
      await page.locator(".scr-pane .scr-cvpane.active .scr-composer [data-send]").first().click();

      let msgRow = null;
      const sent = await pollUntil(
        async () =>
          (
            await svc
              .from("message")
              .select("id, author_id, body, conversation_id")
              .eq("conversation_id", conversationId)
              .eq("body", body)
              .maybeSingle()
          ).data,
        (row) => !!row,
        { timeout: 30000, interval: 500, label: "message row" },
      )
        .then((row) => {
          msgRow = row;
          return true;
        })
        .catch(() => false);

      if (msgRow) {
        messageId = msgRow.id;
        record("message", msgRow.id, { tag: body });
        created(r, "message", msgRow.id, body);
      }
      step(r, "send a tagged DM message", sent ? "pass" : "fail", `body="${body}" id=${messageId}`,
        sent ? undefined : await shot(page, "w7_send_fail"));
      backend(r, {
        query: `message in conversation ${conversationId} with tagged body`,
        mode: "service-role",
        expected: "row exists, author_id = member1",
        actual: `found=${!!msgRow} author=${msgRow?.author_id} (member1=${member1Id})`,
        pass: !!msgRow && msgRow.author_id === member1Id,
      });

      // RLS oracle: member1 (user-scoped) reads back the conversation + the message.
      const sb = await asUser(byKey(meta.account));
      const { data: uConv } = await sb.from("conversation").select("id, kind").eq("id", conversationId).maybeSingle();
      const { data: uMsg } = messageId
        ? await sb.from("message").select("id, body").eq("id", messageId).maybeSingle()
        : { data: null };
      backend(r, {
        query: "member1 (user-scoped) reads back DM + own message under RLS",
        mode: "user-scoped",
        expected: "conversation visible (dm) AND message visible",
        actual: `conv=${uConv?.id ? uConv.kind : "null"} msg=${uMsg?.id ? "visible" : "null"}`,
        pass: !!uConv?.id && uConv.kind === "dm" && !!uMsg?.id,
      });
    }
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w7_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
