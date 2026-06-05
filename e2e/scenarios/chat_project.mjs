// Project chat as owner1: open the project #channel, type+send a tagged message via the
// composer, assert it renders in the thread UI, then confirm a backend message row exists
// (right body + bound to this project's channel_project conversation). owner1 is Engineering
// owner; the ZZTEST project spans Engineering, so owner1 is a project-channel member.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "chat_project", phase: 4, account: "owner1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const s = scaffold();
  const body = tag("hello chat");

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

    await gotoApp(page, `/projects/${s.project.key}/chat`);

    // Chat tab marker + the conversation pane mount.
    await page.waitForSelector(".scr-flow .proj-tabs .ptab.active", { timeout: 20000 });
    await page.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 20000 });
    step(r, "project chat page + composer load", "pass", `channel=${channel?.id ?? "?"}`);

    // Confirm we landed on the right (project) channel: header shows the project-channel subtitle.
    const sub = (await page.locator(".scr-conv-head .sub").first().textContent().catch(() => ""))?.trim();
    step(r, "header is a project channel", /Project channel/.test(sub || "") ? "pass" : "fail", `sub=${sub}`);

    // Type the tagged message into the composer and send via the data-send button.
    const ta = page.locator(".scr-conv .scr-composer textarea[data-composer]");
    await ta.click();
    await ta.fill(body);
    const sendBtn = page.locator(".scr-conv .scr-composer button[data-send]");
    await pollUntil(
      async () => await sendBtn.isEnabled(),
      (v) => v === true,
      { timeout: 5000, interval: 100, label: "send enabled" },
    );
    await sendBtn.click();

    // UI: the message text appears in the thread (composer clears + a .scr-msg renders the body).
    await pollUntil(
      async () => await ta.inputValue(),
      (v) => v === "",
      { timeout: 5000, interval: 100, label: "composer cleared" },
    ).catch(() => {});
    const msgLoc = page.locator(".scr-conv-list .scr-msg", { hasText: body });
    await msgLoc.first().waitFor({ state: "visible", timeout: 15000 });
    const uiCount = await msgLoc.count();
    step(r, "sent message renders in thread", uiCount > 0 ? "pass" : "fail", `matches=${uiCount} body="${body}"`);
    r.evidence.screenshots.push(await shot(page, "chat_project_sent"));

    // Backend (ground truth): a message row exists with this body, bound to the project channel.
    let msgRow = null;
    await pollUntil(
      async () => {
        const { data } = await service()
          .from("message")
          .select("id,body,conversation_id,author_id,deleted_at")
          .eq("conversation_id", channel?.id ?? "")
          .eq("body", body);
        msgRow = data?.[0] ?? null;
        return msgRow;
      },
      (v) => !!v,
      { timeout: 15000, interval: 500, label: "message row persisted" },
    ).catch(() => {});

    if (msgRow) record("message", msgRow.id, { tag: body });
    backend(r, {
      query: `message body="${body}" on conversation ${channel?.id} (service)`,
      mode: "service-role",
      expected: `row exists, conversation_id=${channel?.id}, not deleted`,
      actual: msgRow
        ? `id=${msgRow.id} conv=${msgRow.conversation_id} deleted=${msgRow.deleted_at ?? "null"}`
        : "no row",
      pass: !!msgRow && msgRow.conversation_id === channel?.id && msgRow.deleted_at == null,
    });

    // Backend (RLS): owner1 (project-channel member) can read the message back through their JWT.
    const sb = await asUser(byKey(meta.account));
    const { data: msgU } = await sb
      .from("message")
      .select("id,body,conversation_id")
      .eq("conversation_id", channel?.id ?? "")
      .eq("body", body);
    backend(r, {
      query: `owner1 can read own message via RLS on project channel`,
      mode: "user-scoped",
      expected: "owner1 sees the message (channel member)",
      actual: `visible=${msgU?.length ?? 0}`,
      pass: (msgU?.length ?? 0) === 1 && msgU?.[0]?.id === msgRow?.id,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "chat_project_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
