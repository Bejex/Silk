// Task slide-over detail — drives the /tasks/<key> screen as owner1 and backend-verifies each write:
//   (a) edit title (contentEditable, blur saves)  → task.title
//   (b) add a checklist item + toggle it          → checklist_item (done false → true)
//   (c) add a comment                             → comment (author_id = owner1)
//   (d) attach a file via the hidden Add-files input → file + file_version v1 + storage.objects row
// Every created row is tagged + recorded; only the ZZTEST scaffold task A is touched.
import path from "path";
import { fileURLToPath } from "url";
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag, prefix } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "task_slideover", phase: 1, account: "owner1" };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_TXT = path.resolve(__dirname, "../fixtures/media/zztest.txt");

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const taskId = sc.tasks.A.id;
  const taskKey = sc.tasks.A.key; // ZZTEST-1
  const owner1Id = profileId("owner1@silk.test");
  const svc = service();

  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  try {
    await gotoApp(page, `/tasks/${taskKey}`);
    // The slide-over renders OPEN; the contentEditable title hydrates from the task row.
    await page.waitForSelector(".scr-taskdetail .td .td-title", { timeout: 20000 });
    await pollUntil(
      async () => (await page.locator(".td .td-title").first().textContent())?.trim() || "",
      (t) => t.length > 0,
      { timeout: 20000, interval: 250, label: "title hydrated" },
    );
    const headKey = (await page.locator(".td .td-head .key").first().textContent())?.trim();
    step(r, "slide-over loads for ZZTEST-1", headKey === taskKey ? "pass" : "fail", `head key=${headKey}`);

    // ---- (a) edit the title (append " " + prefix()) ----
    const { data: before } = await svc.from("task").select("title").eq("id", taskId).maybeSingle();
    const newTitle = `${before?.title ?? ""} ${prefix()}`.trim();
    const titleEl = page.locator(".td .td-title").first();
    await titleEl.click();
    // Move caret to end and append the tag suffix, then blur (saveTitle fires on blur).
    await page.evaluate(() => {
      const el = document.getElementById("td-title");
      if (!el) return;
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    });
    await page.keyboard.type(` ${prefix()}`);
    await titleEl.blur();
    const titleOk = await pollUntil(
      async () => (await svc.from("task").select("title").eq("id", taskId).maybeSingle()).data?.title || "",
      (t) => t === newTitle,
      { timeout: 10000, interval: 300, label: "title persisted" },
    ).then(() => true).catch(() => false);
    step(r, "title edit saved in UI", titleOk ? "pass" : "fail", `expected="${newTitle}"`,
      titleOk ? undefined : await shot(page, "task_slideover_title"));
    const { data: afterTitle } = await svc.from("task").select("title").eq("id", taskId).maybeSingle();
    backend(r, {
      query: `task.title (id=${taskId})`,
      mode: "service-role",
      expected: newTitle,
      actual: afterTitle?.title ?? "(none)",
      pass: afterTitle?.title === newTitle,
    });

    // ---- (b) add a checklist item, then toggle it done ----
    const itemBody = tag("step");
    await page.locator("#cl-add-input").fill(itemBody);
    await page.locator("#cl-add-input").press("Enter");
    // wait for the row to appear in the list
    const itemSel = `.clist .citem:has(.clab:text-is("${itemBody}"))`;
    await page.waitForSelector(itemSel, { timeout: 15000 });
    let chkRow = null;
    const chkAdded = await pollUntil(
      async () => (await svc.from("checklist_item").select("*").eq("task_id", taskId).eq("body", itemBody).maybeSingle()).data,
      (row) => !!row,
      { timeout: 10000, interval: 300, label: "checklist row" },
    ).then((row) => { chkRow = row; return true; }).catch(() => false);
    step(r, "checklist item added in UI", chkAdded ? "pass" : "fail", `body="${itemBody}"`,
      chkAdded ? undefined : await shot(page, "task_slideover_checklist"));
    if (chkRow) { record("checklist_item", chkRow.id, { tag: itemBody }); created(r, "checklist_item", chkRow.id, itemBody); }
    backend(r, {
      query: `checklist_item done after add (id=${chkRow?.id})`,
      mode: "service-role",
      expected: "done=false",
      actual: `done=${chkRow?.done}`,
      pass: chkRow?.done === false,
    });

    // toggle it done (click the row)
    await page.locator(itemSel).first().click();
    await page.waitForSelector(`.clist .citem.done:has(.clab:text-is("${itemBody}"))`, { timeout: 15000 }).catch(() => {});
    const toggledOk = await pollUntil(
      async () => (await svc.from("checklist_item").select("done").eq("id", chkRow?.id).maybeSingle()).data?.done,
      (d) => d === true,
      { timeout: 10000, interval: 300, label: "checklist toggled" },
    ).then(() => true).catch(() => false);
    step(r, "checklist item toggled in UI", toggledOk ? "pass" : "fail", undefined,
      toggledOk ? undefined : await shot(page, "task_slideover_toggle"));
    const { data: afterToggle } = await svc.from("checklist_item").select("done").eq("id", chkRow?.id).maybeSingle();
    backend(r, {
      query: `checklist_item.done after toggle (id=${chkRow?.id})`,
      mode: "service-role",
      expected: "done=true",
      actual: `done=${afterToggle?.done}`,
      pass: afterToggle?.done === true,
    });

    // ---- (c) add a comment ----
    const commentBody = tag("comment body");
    await page.locator("#cmt-ta").fill(commentBody);
    await page.locator("#cmt-send").click();
    await page.waitForSelector(`#cmt-list .cmt .ctext:text-is("${commentBody}")`, { timeout: 15000 });
    let cmtRow = null;
    const cmtAdded = await pollUntil(
      async () => (await svc.from("comment").select("*").eq("task_id", taskId).eq("body", commentBody).maybeSingle()).data,
      (row) => !!row,
      { timeout: 10000, interval: 300, label: "comment row" },
    ).then((row) => { cmtRow = row; return true; }).catch(() => false);
    step(r, "comment added in UI", cmtAdded ? "pass" : "fail", `body="${commentBody}"`,
      cmtAdded ? undefined : await shot(page, "task_slideover_comment"));
    if (cmtRow) { record("comment", cmtRow.id, { tag: commentBody }); created(r, "comment", cmtRow.id, commentBody); }
    backend(r, {
      query: `comment.author_id == owner1 (id=${cmtRow?.id})`,
      mode: "service-role",
      expected: `author_id=${owner1Id}`,
      actual: `author_id=${cmtRow?.author_id}`,
      pass: cmtRow?.author_id === owner1Id,
    });

    // ---- (d) attach a file to the task via the Attachments "Add files" hidden input ----
    // The hidden input is the first input[type=file] inside the .ablock-h (Add files button).
    const fileInput = page.locator(".scr-att .ablock-h input[type=file]").first();
    await fileInput.setInputFiles(FIXTURE_TXT);
    // wait for the row to render in the attachments list
    await page.waitForSelector('.scr-att .att-list .att-row', { timeout: 20000 });
    let fileRow = null;
    const fileAdded = await pollUntil(
      async () => (await svc.from("file").select("*").eq("parent_type", "task").eq("parent_id", taskId).eq("name", "zztest.txt").maybeSingle()).data,
      (row) => !!row,
      { timeout: 15000, interval: 400, label: "file row" },
    ).then((row) => { fileRow = row; return true; }).catch(() => false);
    step(r, "file attached in UI", fileAdded ? "pass" : "fail", `name=zztest.txt parent=task/${taskId}`,
      fileAdded ? undefined : await shot(page, "task_slideover_file"));
    if (fileRow) { record("file", fileRow.id, { tag: "task attachment zztest.txt" }); created(r, "file", fileRow.id, "zztest.txt"); }

    backend(r, {
      query: `file row parent_type/parent_id (id=${fileRow?.id})`,
      mode: "service-role",
      expected: `parent_type=task parent_id=${taskId}`,
      actual: `parent_type=${fileRow?.parent_type} parent_id=${fileRow?.parent_id}`,
      pass: fileRow?.parent_type === "task" && fileRow?.parent_id === taskId,
    });

    // file_version v1
    const { data: versions } = await svc.from("file_version").select("*").eq("file_id", fileRow?.id ?? "00000000-0000-0000-0000-000000000000");
    const v1 = (versions ?? []).find((v) => v.version_no === 1) ?? null;
    if (v1) { record("file_version", v1.id, { tag: "v1 zztest.txt" }); created(r, "file_version", v1.id, "v1"); }
    backend(r, {
      query: `file_version v1 for file ${fileRow?.id}`,
      mode: "service-role",
      expected: "exactly 1 version, version_no=1",
      actual: `count=${versions?.length ?? 0} v1=${!!v1} storage_path=${v1?.storage_path ?? "(none)"}`,
      pass: (versions?.length ?? 0) === 1 && !!v1 && v1.version_no === 1,
    });

    // storage.objects row at the version's storage_path — verify via the Storage API.
    // storage.objects is not exposed to PostgREST, so list the object's directory prefix and
    // confirm the basename is present (a list hit == a storage.objects row at that path).
    let storageOk = false;
    let storageDetail = "no version path";
    if (v1?.storage_path) {
      const sp = v1.storage_path;
      const dir = sp.slice(0, sp.lastIndexOf("/"));
      const base = sp.slice(sp.lastIndexOf("/") + 1);
      const { data: listed, error: listErr } = await svc.storage.from("files").list(dir, { limit: 100 });
      const hit = (listed ?? []).some((o) => o.name === base);
      // corroborate with a signed URL (only succeeds if the object exists)
      const { data: signed } = await svc.storage.from("files").createSignedUrl(sp, 60);
      storageOk = hit && !!signed?.signedUrl;
      storageDetail = `dir=${dir} base=${base} listHit=${hit} signed=${!!signed?.signedUrl}${listErr ? " listErr=" + listErr.message : ""}`;
    }
    backend(r, {
      query: `storage.objects at version storage_path`,
      mode: "service-role",
      expected: "object present in files bucket at storage_path",
      actual: storageDetail,
      pass: storageOk,
    });
    if (storageOk) record("storage.object", v1.storage_path, { tag: "files bucket object" });

    r.evidence.screenshots.push(await shot(page, "task_slideover_done"));

    // ---- RLS oracle: owner1 (Eng owner) can read their own writes back ----
    const sb = await asUser(byKey(meta.account));
    const { data: uTask } = await sb.from("task").select("title").eq("id", taskId).maybeSingle();
    const { data: uChk } = await sb.from("checklist_item").select("id, done").eq("id", chkRow?.id ?? "0").maybeSingle();
    const { data: uCmt } = await sb.from("comment").select("id, author_id").eq("id", cmtRow?.id ?? "0").maybeSingle();
    const { data: uFile } = await sb.from("file").select("id").eq("id", fileRow?.id ?? "0").maybeSingle();
    const rlsPass =
      uTask?.title === newTitle && uChk?.done === true && uCmt?.author_id === owner1Id && !!uFile?.id;
    backend(r, {
      query: "owner1 (user-scoped) reads back title/checklist/comment/file",
      mode: "user-scoped",
      expected: "all four visible & correct under RLS",
      actual: `title=${uTask?.title === newTitle} chkDone=${uChk?.done} cmtAuthor=${uCmt?.author_id === owner1Id} file=${!!uFile?.id}`,
      pass: rlsPass,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "task_slideover_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
