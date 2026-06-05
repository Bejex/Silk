// PAIRED — realtime chat in the ZZTEST project channel. member1 (Engineering) and member2
// (Security) are both implicit members of the project channel_project conversation.
// Two browser contexts both open /projects/<key>/chat and we exercise three live behaviors:
//   1) live receive — member1 sends a tagged message, member2's open thread DOM shows it via Realtime.
//   2) typing presence — member1 fires keystrokes (~3s); member2 sees the TypingIndicator (.scr-typing).
//   3) mention routing — member1 @-mentions member2 via the [data-mpop] popover and sends; a
//      notification row is routed to member2 (type='mention', scope_id=conversation_id) and the
//      stored message body carries the @[[uuid]] token (service-role ground truth).
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "realtime_chat", phase: 4, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  const s = scaffold();
  const me = profileId("member1@silk.test"); // sender
  const peer = profileId("member2@silk.test"); // recipient of live msg + mention

  const liveBody = tag("rt chat");
  const mentionTail = tag("rt mention");

  const ctxA = await contextFor(browser, "member1");
  const ctxB = await contextFor(browser, "member2");
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();
  attachRecorders(pageA, bucket);
  attachRecorders(pageB, bucket);

  // Snapshot member2's mention notifications up front so we prove the one we trigger is NEW.
  const { data: notifBefore } = await service()
    .from("notification")
    .select("id")
    .eq("recipient_id", peer)
    .eq("type", "mention");
  const beforeIds = new Set((notifBefore ?? []).map((n) => n.id));

  try {
    // Ground truth: the project's channel_project conversation (auto-provisioned per migration 23).
    const { data: chRows } = await service()
      .from("conversation")
      .select("id,kind,project_id,title")
      .eq("project_id", s.project.id)
      .eq("kind", "channel_project");
    const channel = chRows?.[0] ?? null;
    backend(r, {
      query: `conversation kind=channel_project for project ${s.project.key} (service)`,
      mode: "service-role",
      expected: "exactly one project channel exists",
      actual: `count=${chRows?.length ?? 0} id=${channel?.id ?? "none"}`,
      pass: !!channel && (chRows?.length ?? 0) === 1,
    });

    // Both members open the project chat and wait for the composer + a project-channel header.
    await Promise.all([
      gotoApp(pageA, `/projects/${s.project.key}/chat`),
      gotoApp(pageB, `/projects/${s.project.key}/chat`),
    ]);
    await Promise.all([
      pageA.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 20000 }),
      pageB.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 20000 }),
    ]);
    const subA = (await pageA.locator(".scr-conv-head .sub").first().textContent().catch(() => ""))?.trim();
    step(
      r,
      "both members open the project channel chat",
      /Project channel/.test(subA || "") ? "pass" : "fail",
      `headerA="${subA}" channel=${channel?.id ?? "?"}`,
    );

    // ---- 1) LIVE RECEIVE -------------------------------------------------
    // member1 sends a tagged message; member2's thread DOM must show it via Realtime (no reload).
    const taA = pageA.locator(".scr-conv .scr-composer textarea[data-composer]");
    await taA.click();
    await taA.fill(liveBody);
    const sendA = pageA.locator(".scr-conv .scr-composer button[data-send]");
    await pollUntil(async () => await sendA.isEnabled(), (v) => v === true, {
      timeout: 5000,
      interval: 100,
      label: "send enabled (A)",
    });
    await sendA.click();

    // It first renders in member1's own thread (optimistic via invalidation).
    const ownMsg = pageA.locator(".scr-conv-list .scr-msg", { hasText: liveBody });
    await ownMsg.first().waitFor({ state: "visible", timeout: 15000 });
    step(r, "sender sees own message in thread", (await ownMsg.count()) > 0 ? "pass" : "fail", `body="${liveBody}"`);

    // The realtime assertion: member2's thread DOM surfaces the same text without navigating.
    const peerMsg = pageB.locator(".scr-conv-list .scr-msg", { hasText: liveBody });
    let liveSeen = false;
    await pollUntil(
      async () => await peerMsg.count(),
      (n) => n > 0,
      { timeout: 15000, interval: 300, label: "member2 receives message live" },
    )
      .then(() => (liveSeen = true))
      .catch(() => {});
    step(
      r,
      "member2 receives the message live (realtime)",
      liveSeen ? "pass" : "fail",
      `peerMatches=${await peerMsg.count()}`,
      await shot(pageB, "realtime_chat_live_receive_B"),
    );

    // Ground truth for the live message (and record it for cleanup).
    let liveRow = null;
    await pollUntil(
      async () => {
        const { data } = await service()
          .from("message")
          .select("id,body,conversation_id,author_id,deleted_at")
          .eq("conversation_id", channel?.id ?? "")
          .eq("body", liveBody);
        liveRow = data?.[0] ?? null;
        return liveRow;
      },
      (v) => !!v,
      { timeout: 15000, interval: 500, label: "live message persisted" },
    ).catch(() => {});
    if (liveRow) record("message", liveRow.id, { tag: liveBody });
    backend(r, {
      query: `live message body="${liveBody}" on project channel (service)`,
      mode: "service-role",
      expected: `row exists on conversation ${channel?.id}, author=member1, not deleted`,
      actual: liveRow
        ? `id=${liveRow.id} conv=${liveRow.conversation_id} author=${liveRow.author_id} deleted=${liveRow.deleted_at ?? "null"}`
        : "no row",
      pass:
        !!liveRow &&
        liveRow.conversation_id === channel?.id &&
        liveRow.author_id === me &&
        liveRow.deleted_at == null,
    });

    // ---- 2) TYPING PRESENCE ---------------------------------------------
    // member1 types real keystrokes for ~3s; the composer's onChange broadcasts a throttled
    // 'typing' presence (~once / 2s). member2's pane should surface the TypingIndicator within ~6s.
    // member2's typing row starts hidden (.scr-typing.hide). We wait for the non-hidden variant.
    const typingVisibleBefore = await pageB.locator(".scr-conv .scr-typing:not(.hide)").count();
    await taA.click();
    // Fire real keystrokes spread across ~3.5s so at least one passes the 2s throttle window.
    // Each .type() char dispatches a React onChange → onTyping() broadcast on member1's pane.
    const typeChars = "typingnow".split("");
    for (let i = 0; i < typeChars.length; i++) {
      await taA.type(typeChars[i], { delay: 0 });
      await pageA.waitForTimeout(400);
    }

    let typingSeen = false;
    await pollUntil(
      async () => await pageB.locator(".scr-conv .scr-typing:not(.hide)").count(),
      (n) => n > 0,
      { timeout: 6000, interval: 250, label: "member2 sees typing indicator" },
    )
      .then(() => (typingSeen = true))
      .catch(() => {});
    const typingLabel = typingSeen
      ? (await pageB.locator(".scr-conv .scr-typing:not(.hide)").first().textContent().catch(() => ""))?.trim()
      : "";
    step(
      r,
      "member2 sees member1's typing indicator within ~6s",
      typingSeen ? "pass" : "fail",
      `visibleBefore=${typingVisibleBefore} label="${typingLabel}"`,
      await shot(pageB, "realtime_chat_typing_B"),
    );

    // Clear member1's in-progress typing text so the mention composer starts clean.
    await taA.fill("");

    // ---- 3) MENTION ROUTING ---------------------------------------------
    // member1 types '@', the [data-mpop] popover opens; pick member2's row, then append a tagged
    // tail and send. Backend: a NEW notification for member2 (type 'mention'), and the stored
    // message body carries the @[[uuid]] token for member2.
    // NOTE: the composer matches the mention query against the DISPLAY name (full_name), not the
    // email prefix — member2's name is "Member Two". Typing "@Two" uniquely narrows to that row.
    await taA.click();
    await taA.fill("");
    await taA.type("@Two");
    const mpop = pageA.locator(".scr-conv .scr-composer [data-mpop]");
    await mpop.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
    const popVisible = await mpop.isVisible().catch(() => false);
    // Pick member2's row (the popover renders only matching members; "Two" → just "Member Two").
    const opts = pageA.locator(".scr-conv .scr-composer [data-mpop] .scr-mopt");
    await pollUntil(async () => await opts.count(), (n) => n >= 1, {
      timeout: 6000,
      interval: 150,
      label: "mention options present",
    }).catch(() => {});
    const optCount = await opts.count();
    const m2Opt = pageA
      .locator(".scr-conv .scr-composer [data-mpop] .scr-mopt", { hasText: "Member Two" })
      .first();
    const m2Present = (await m2Opt.count()) > 0;
    const target = m2Present ? m2Opt : opts.first();
    if (optCount > 0) await target.click();
    step(
      r,
      "mention popover opens with member2 (Member Two) pickable",
      popVisible && m2Present ? "pass" : "fail",
      `popVisible=${popVisible} opts=${optCount} member2Present=${m2Present}`,
    );

    // pickMention moves the caret to the end of the inserted '@Member Two ' token via
    // requestAnimationFrame; wait for the composer to reflect the inserted token before typing
    // the tail, otherwise early keystrokes land at the old caret and the tag gets fragmented.
    await pollUntil(
      async () => await taA.inputValue(),
      (v) => /@Member Two\s/.test(v || ""),
      { timeout: 5000, interval: 100, label: "mention token inserted in composer" },
    ).catch(() => {});
    await pageA.waitForTimeout(150);

    // Append a tagged tail so the message is unique + cleanup-targetable, then send.
    await taA.type(mentionTail);
    const sendBtnA = pageA.locator(".scr-conv .scr-composer button[data-send]");
    await pollUntil(async () => await sendBtnA.isEnabled(), (v) => v === true, {
      timeout: 5000,
      interval: 100,
      label: "send enabled (mention)",
    });
    await sendBtnA.click();
    await pollUntil(async () => await taA.inputValue(), (v) => v === "", {
      timeout: 5000,
      interval: 100,
      label: "composer cleared (mention)",
    }).catch(() => {});
    r.evidence.screenshots.push(await shot(pageA, "realtime_chat_mention_sent_A"));

    // Ground truth: the stored message body must contain the @[[member2-uuid]] token + our tail.
    let mentionRow = null;
    await pollUntil(
      async () => {
        const { data } = await service()
          .from("message")
          .select("id,body,conversation_id,author_id")
          .eq("conversation_id", channel?.id ?? "")
          .ilike("body", `%${mentionTail}%`);
        mentionRow = data?.[0] ?? null;
        return mentionRow;
      },
      (v) => !!v,
      { timeout: 15000, interval: 500, label: "mention message persisted" },
    ).catch(() => {});
    if (mentionRow) record("message", mentionRow.id, { tag: mentionTail });
    const token = `@[[${peer}]]`;
    const bodyHasToken = !!mentionRow && (mentionRow.body || "").includes(token);
    step(
      r,
      "mention message stores the @[[uuid]] token for member2",
      bodyHasToken ? "pass" : "fail",
      mentionRow ? `body="${mentionRow.body}" expectsToken=${token}` : "no message row",
      await shot(pageB, "realtime_chat_mention_B"),
    );
    backend(r, {
      query: `mention message body contains @[[${peer}]] on project channel (service)`,
      mode: "service-role",
      expected: `stored body carries member2's @[[uuid]] token`,
      actual: mentionRow ? `id=${mentionRow.id} body="${mentionRow.body}"` : "no row",
      pass: bodyHasToken && mentionRow.author_id === me,
    });

    // Ground truth: a NEW mention notification routed to member2 (type='mention', scope_id=channel).
    // NOTE: the message-routing trigger (migration 25) uses notification.type='mention' for channel
    // @-mentions with scope=null + scope_id=conversation_id (the spec's "scope 'message' or similar").
    let notif = null;
    await pollUntil(
      async () => {
        const { data } = await service()
          .from("notification")
          .select("id,recipient_id,actor_id,type,scope,scope_id,read_at")
          .eq("recipient_id", peer)
          .eq("type", "mention")
          .eq("scope_id", channel?.id ?? "")
          .order("created_at", { ascending: false });
        notif = (data ?? []).find((n) => !beforeIds.has(n.id)) ?? null;
        return notif;
      },
      (v) => !!v,
      { timeout: 10000, interval: 500, label: "mention notification routed to member2" },
    ).catch(() => {});
    if (notif) record("notification", notif.id, { tag: `mention member1->member2 ${mentionTail}` });
    backend(r, {
      query: `NEW notification recipient=member2 type='mention' scope_id=channel (service)`,
      mode: "service-role",
      expected: `a new mention notification for member2, actor=member1, scope_id=${channel?.id}`,
      actual: notif
        ? `id=${notif.id} type=${notif.type} actor=${notif.actor_id} scope=${notif.scope ?? "null"} scope_id=${notif.scope_id}`
        : "no new mention notification",
      pass: !!notif && notif.actor_id === me && notif.scope_id === channel?.id,
    });

    // RLS: member2 can read their own mention notification through their JWT.
    const sbB = await asUser(byKey("member2"));
    const { data: notifU } = notif
      ? await sbB.from("notification").select("id,recipient_id").eq("id", notif.id)
      : { data: [] };
    backend(r, {
      query: `member2 reads own mention notification via RLS`,
      mode: "user-scoped",
      expected: "member2 sees the notification routed to them",
      actual: `visible=${notifU?.length ?? 0}`,
      pass: (notifU?.length ?? 0) === 1 && notifU?.[0]?.recipient_id === peer,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(pageA, "realtime_chat_error"));
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
  return finish(r, bucket);
}
