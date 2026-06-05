// Message edit + soft-delete in the ZZTEST project channel, as owner1 (Engineering owner,
// hence a project-channel member). Edit and delete have NO UI affordance — neither MessageGroup
// nor ConversationPane expose any edit/trash control — so we drive both mutations through the
// author's own JWT (asUser(owner1), allowed by the message_update_own RLS policy) and verify the
// pane re-renders LIVE: the open thread subscribes to realtime UPDATEs on the message table
// (useRealtimeMessages -> invalidate messages query), MessageGroup renders the '(edited)' marker
// on edited_at and the muted 'Message deleted' line on deleted_at.
//
// NOTE (app gap): edit/delete are UNWIRED in the UI — there is no button to invoke them. The
// realtime render path works, but a user can never trigger it. Reported as a polish bug.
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

export const meta = { name: "chat_edit_delete", phase: 4, account: "owner1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const s = scaffold();
  const originalBody = tag("to-edit");
  const editedBody = tag("edited body");

  try {
    // Ground truth: the project's auto-provisioned channel_project conversation.
    const { data: chRows } = await service()
      .from("conversation")
      .select("id,kind,project_id")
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
    await page.waitForSelector(".scr-flow .proj-tabs .ptab.active", { timeout: 20000 });
    await page.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 20000 });
    step(r, "project chat page + composer load", "pass", `channel=${channel?.id ?? "?"}`);

    // --- Send the message-to-edit via the composer (the one path that IS wired). ---
    const ta = page.locator(".scr-conv .scr-composer textarea[data-composer]");
    await ta.click();
    await ta.fill(originalBody);
    const sendBtn = page.locator(".scr-conv .scr-composer button[data-send]");
    await pollUntil(
      async () => await sendBtn.isEnabled(),
      (v) => v === true,
      { timeout: 5000, interval: 100, label: "send enabled" },
    );
    await sendBtn.click();

    const origMsgLoc = page.locator(".scr-conv-list .scr-msg", { hasText: originalBody });
    await origMsgLoc.first().waitFor({ state: "visible", timeout: 15000 });
    step(r, "original message renders in thread", (await origMsgLoc.count()) > 0 ? "pass" : "fail",
      `body="${originalBody}"`);

    // Resolve the backend row (so we can drive edit/delete by id) + record for cleanup.
    let msgRow = null;
    await pollUntil(
      async () => {
        const { data } = await service()
          .from("message")
          .select("id,body,conversation_id,author_id,edited_at,deleted_at")
          .eq("conversation_id", channel?.id ?? "")
          .eq("body", originalBody);
        msgRow = data?.[0] ?? null;
        return msgRow;
      },
      (v) => !!v,
      { timeout: 15000, interval: 500, label: "message row persisted" },
    ).catch(() => {});
    if (msgRow) record("message", msgRow.id, { tag: originalBody });
    step(r, "message row persisted (resolve id)", msgRow ? "pass" : "fail",
      `id=${msgRow?.id ?? "none"} edited=${msgRow?.edited_at ?? "null"} deleted=${msgRow?.deleted_at ?? "null"}`);

    // --- NEGATIVE: confirm the UI exposes NO edit/delete affordance on the message. ---
    // Hover the message group and look for any per-message edit/trash/delete control.
    const grp = page.locator(".scr-grp", { hasText: originalBody }).first();
    await grp.hover().catch(() => {});
    const editAffordance = await page
      .locator(
        ".scr-grp button, .scr-grp [data-edit], .scr-grp [data-delete], .scr-grp [aria-label*='Edit' i], .scr-grp [aria-label*='Delete' i], .scr-grp [title*='Edit' i], .scr-grp [title*='Delete' i]",
      )
      .count();
    step(r, "NO edit/delete UI affordance on message (app gap)", editAffordance === 0 ? "pass" : "fail",
      `affordances found=${editAffordance} — edit/delete are unwired in the UI`);
    r.evidence.screenshots.push(await shot(page, "chat_edit_delete_no_affordance"));

    // --- EDIT via author JWT (RLS message_update_own). Pane should re-render via realtime. ---
    const sb = await asUser(byKey(meta.account));
    const editAtIso = new Date().toISOString();
    const { error: editErr } = await sb
      .from("message")
      .update({ body: editedBody, edited_at: editAtIso })
      .eq("id", msgRow?.id ?? "");
    step(r, "owner1 edits own message (asUser update)", !editErr ? "pass" : "fail",
      editErr ? editErr.message : `body→"${editedBody}" edited_at set`);

    // UI: the edited body appears AND the '(edited)' marker renders on the same .scr-msg, while
    // the original body is gone (the open pane reads realtime UPDATE -> messages re-query).
    const editedMsgLoc = page.locator(".scr-conv-list .scr-msg", { hasText: editedBody });
    await editedMsgLoc.first().waitFor({ state: "visible", timeout: 20000 });
    await pollUntil(
      async () => await page.locator(".scr-conv-list .scr-msg", { hasText: originalBody }).count(),
      (n) => n === 0,
      { timeout: 20000, interval: 400, label: "original body replaced" },
    ).catch(() => {});
    const editedMarker = await editedMsgLoc.locator(".edited", { hasText: "(edited)" }).count();
    const origStillThere = await page.locator(".scr-conv-list .scr-msg", { hasText: originalBody }).count();
    step(
      r,
      "UI re-renders edited body + '(edited)' marker (realtime)",
      (await editedMsgLoc.count()) > 0 && editedMarker > 0 && origStillThere === 0 ? "pass" : "fail",
      `editedVisible=${await editedMsgLoc.count()} marker=${editedMarker} origLeft=${origStillThere}`,
    );
    r.evidence.screenshots.push(await shot(page, "chat_edit_delete_edited"));

    // Backend: edited_at is set, body updated, still bound to the same conversation, not deleted.
    const { data: afterEdit } = await service()
      .from("message")
      .select("id,body,edited_at,deleted_at,conversation_id")
      .eq("id", msgRow?.id ?? "");
    const editedRow = afterEdit?.[0] ?? null;
    backend(r, {
      query: `message ${msgRow?.id} after edit (service)`,
      mode: "service-role",
      expected: `body="${editedBody}", edited_at set, deleted_at null`,
      actual: editedRow
        ? `body="${editedRow.body}" edited_at=${editedRow.edited_at ?? "null"} deleted=${editedRow.deleted_at ?? "null"}`
        : "no row",
      pass:
        !!editedRow &&
        editedRow.body === editedBody &&
        editedRow.edited_at != null &&
        editedRow.deleted_at == null &&
        editedRow.conversation_id === channel?.id,
    });

    // --- SOFT-DELETE via author JWT. Pane should swap to the muted 'Message deleted' line. ---
    const delAtIso = new Date().toISOString();
    const { error: delErr } = await sb
      .from("message")
      .update({ deleted_at: delAtIso })
      .eq("id", msgRow?.id ?? "");
    step(r, "owner1 soft-deletes own message (asUser update)", !delErr ? "pass" : "fail",
      delErr ? delErr.message : "deleted_at set");

    // UI: a muted '.scr-msg.deleted' "Message deleted" placeholder appears and the edited body is gone.
    const deletedLoc = page.locator(".scr-conv-list .scr-msg.deleted", { hasText: "Message deleted" });
    await deletedLoc.first().waitFor({ state: "visible", timeout: 20000 });
    await pollUntil(
      async () => await page.locator(".scr-conv-list .scr-msg", { hasText: editedBody }).count(),
      (n) => n === 0,
      { timeout: 20000, interval: 400, label: "edited body hidden after delete" },
    ).catch(() => {});
    const editedStillThere = await page.locator(".scr-conv-list .scr-msg", { hasText: editedBody }).count();
    step(
      r,
      "UI shows muted 'Message deleted' placeholder (realtime)",
      (await deletedLoc.count()) > 0 && editedStillThere === 0 ? "pass" : "fail",
      `deletedPlaceholders=${await deletedLoc.count()} editedLeft=${editedStillThere}`,
    );
    r.evidence.screenshots.push(await shot(page, "chat_edit_delete_deleted"));

    // Backend: deleted_at is set (and edited_at is still preserved) — the row is soft-deleted, not removed.
    const { data: afterDel } = await service()
      .from("message")
      .select("id,body,edited_at,deleted_at")
      .eq("id", msgRow?.id ?? "");
    const deletedRow = afterDel?.[0] ?? null;
    backend(r, {
      query: `message ${msgRow?.id} after soft-delete (service)`,
      mode: "service-role",
      expected: "deleted_at set, edited_at still set, row still present",
      actual: deletedRow
        ? `edited_at=${deletedRow.edited_at ?? "null"} deleted_at=${deletedRow.deleted_at ?? "null"}`
        : "no row",
      pass: !!deletedRow && deletedRow.deleted_at != null && deletedRow.edited_at != null,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "chat_edit_delete_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
