// Files + versioning as owner1 on the ZZTEST project's Files tab.
// Exercises the full lifecycle against the ported .scr-files UI + the
// allocate_file_version / restore_file_version RPCs + storage.objects:
//   1) upload v1 (hidden input[type=file]) -> file + file_version v1 + storage object
//   2) re-upload the SAME name with new content -> a SECOND version; current -> v2
//   3) rename (window.prompt) -> file.name updated
//   4) version history -> restore v1 -> file.current_version_id back to v1
//   5) download -> popup opens a signed /storage/v1/object/sign/files/...?token= URL
//   6) delete (window.confirm) -> file row + its file_version rows gone
//
// Additive + tagged: the uploaded file's BASENAME is a tagged, run-unique name
// (the unique index is on parent+lower(name)), so we never collide with seeded
// files or prior runs, and we only ever touch the single file we created.
import fs from "fs";
import os from "os";
import path from "path";
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp, acceptDialogOnce } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { profileId } from "../lib/ids.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "files", phase: 5, account: "owner1" };

const FIXTURE_V1 = path.resolve(process.cwd(), "e2e/fixtures/media/zztest.txt");
const FIXTURE_V2 = path.resolve(process.cwd(), "e2e/fixtures/media/zztest-v2.txt");

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const svc = service();
  const owner1Id = profileId("owner1@silk.test");
  const proj = scaffold().project;

  // Run-unique, tagged basename so the upload never collides with seeded files or a
  // prior (even failed) attempt of this same run (unique index is on
  // parent_type+parent_id+lower(name)). The tag() prefix keeps it inside the cleanup
  // scope; the timestamp suffix makes each attempt's logical file fresh. Two temp
  // copies SHARE this basename: copy A = v1 content, copy B = v2 content.
  const fileName = tag(`${Date.now()} zztest.txt`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "silk-files-"));
  const stageA = path.join(tmpDir, fileName);
  const stageB = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "silk-files-")), fileName);
  fs.copyFileSync(FIXTURE_V1, stageA);
  fs.copyFileSync(FIXTURE_V2, stageB);
  const v1Size = fs.statSync(stageA).size;
  const v2Size = fs.statSync(stageB).size;

  let fileId = null;

  try {
    await gotoApp(page, `/projects/${proj.key}/files`);
    await page.waitForSelector(".scr-files .files-bar", { timeout: 20000 });
    // The Files page's upload guard early-returns while the project query is
    // still loading (projectId === ""). The .ps-key sub-header shows the project
    // KEY even as a not-loaded fallback, so it is NOT a reliable "loaded" signal;
    // .ps-name only renders the real project.name once useProject() resolves.
    await page.waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, proj.name, { timeout: 25000 });
    step(r, "files tab loads (project resolved)", "pass", `project=${proj.key}`);

    // ---- (1) upload v1 via the hidden input[type=file] ----
    const fileInput = page.locator('.scr-files .files-bar input[type=file]').first();
    await fileInput.setInputFiles(stageA);

    let fileRow = null;
    const uploaded = await pollUntil(
      async () =>
        (
          await svc
            .from("file")
            .select("*")
            .eq("parent_type", "project")
            .eq("parent_id", proj.id)
            .eq("name", fileName)
            .maybeSingle()
        ).data,
      (row) => !!row,
      { timeout: 60000, interval: 500, label: "file row" },
    )
      .then((row) => {
        fileRow = row;
        return true;
      })
      .catch(() => false);
    step(r, "v1 upload creates a file row", uploaded ? "pass" : "fail", `name=${fileName}`,
      uploaded ? undefined : await shot(page, "files_upload"));
    if (fileRow) {
      fileId = fileRow.id;
      record("file", fileRow.id, { tag: fileName });
      created(r, "file", fileRow.id, fileName);
    }
    if (!fileId) throw new Error("v1 upload never produced a file row — aborting downstream steps");

    // wait for the row to render in the UI list too
    await page.waitForSelector(`.scr-files .frow[data-id="${fileId}"]`, { timeout: 30000 }).catch(() => {});

    // file_version v1 (service-role ground truth)
    let { data: versions } = await svc.from("file_version").select("*").eq("file_id", fileId ?? "0").order("version_no");
    let v1 = (versions ?? []).find((v) => v.version_no === 1) ?? null;
    if (v1) {
      record("file_version", v1.id, { tag: "v1 " + fileName });
      created(r, "file_version", v1.id, "v1");
    }
    backend(r, {
      query: `file_version v1 for file ${fileId}`,
      mode: "service-role",
      expected: "1 version, version_no=1, file.current_version_id -> v1",
      actual: `count=${versions?.length ?? 0} v1=${!!v1} size=${v1?.size_bytes} current=${fileRow?.current_version_id === v1?.id}`,
      pass: (versions?.length ?? 0) === 1 && !!v1 && v1.version_no === 1 &&
        Number(v1.size_bytes) === v1Size && fileRow?.current_version_id === v1.id,
    });

    // storage.objects at v1's storage_path (list the dir + signed URL corroboration)
    let storageOk = false;
    let storageDetail = "no version path";
    if (v1?.storage_path) {
      const sp = v1.storage_path;
      const dir = sp.slice(0, sp.lastIndexOf("/"));
      const base = sp.slice(sp.lastIndexOf("/") + 1);
      const { data: listed } = await svc.storage.from("files").list(dir, { limit: 100 });
      const hit = (listed ?? []).some((o) => o.name === base);
      const { data: signed } = await svc.storage.from("files").createSignedUrl(sp, 60);
      storageOk = hit && !!signed?.signedUrl;
      storageDetail = `dir=${dir} base=${base} listHit=${hit} signed=${!!signed?.signedUrl}`;
      if (storageOk) record("storage.object", sp, { tag: "files bucket object v1" });
    }
    backend(r, {
      query: "storage.objects at v1 storage_path",
      mode: "service-role",
      expected: "object present in files bucket at storage_path",
      actual: storageDetail,
      pass: storageOk,
    });

    // ---- (2) re-upload the SAME name (different content) -> v2 ----
    await fileInput.setInputFiles(stageB);
    let v2 = null;
    const versioned = await pollUntil(
      async () => (await svc.from("file_version").select("*").eq("file_id", fileId ?? "0")).data,
      (rows) => (rows ?? []).length === 2,
      { timeout: 45000, interval: 500, label: "file_version count=2" },
    )
      .then((rows) => {
        versions = rows;
        v2 = (rows ?? []).find((v) => v.version_no === 2) ?? null;
        return true;
      })
      .catch(() => false);
    if (v2) {
      record("file_version", v2.id, { tag: "v2 " + fileName });
      created(r, "file_version", v2.id, "v2");
      record("storage.object", v2.storage_path, { tag: "files bucket object v2" });
    }
    const { data: fileAfterV2 } = await svc.from("file").select("current_version_id").eq("id", fileId).maybeSingle();
    backend(r, {
      query: `re-upload same name -> 2 versions, current -> v2 (file ${fileId})`,
      mode: "service-role",
      expected: "count=2, file.current_version_id == v2.id, v2 size differs",
      actual: `count=${versions?.length ?? 0} v2=${!!v2} current==v2:${fileAfterV2?.current_version_id === v2?.id} v2size=${v2?.size_bytes}`,
      pass: versioned && (versions?.length ?? 0) === 2 && !!v2 &&
        fileAfterV2?.current_version_id === v2.id && Number(v2.size_bytes) === v2Size,
    });

    // ---- (3) rename via window.prompt -> file.name updated ----
    const newName = tag("renamed.txt");
    const rowSel = `.scr-files .frow[data-id="${fileId}"]`;
    await openRowMenu(page, rowSel);
    acceptDialogOnce(page, newName);
    await page.locator(`${rowSel} .dd-menu .mi`, { hasText: "Rename" }).first().click();

    const renamed = await pollUntil(
      async () => (await svc.from("file").select("name").eq("id", fileId).maybeSingle()).data,
      (row) => row?.name === newName,
      { timeout: 15000, interval: 400, label: "file renamed" },
    ).then(() => true).catch(() => false);
    step(r, "rename via prompt updates the file row", renamed ? "pass" : "fail", `name->${newName}`,
      renamed ? undefined : await shot(page, "files_rename"));
    backend(r, {
      query: `file.name after rename (id ${fileId})`,
      mode: "service-role",
      expected: `name=${newName}`,
      actual: (await svc.from("file").select("name").eq("id", fileId).maybeSingle()).data?.name,
      pass: renamed,
    });

    // ---- (4) version history -> restore v1 -> current_version_id back to v1 ----
    await page.waitForSelector(rowSel, { timeout: 10000 });
    await openRowMenu(page, rowSel);
    await page.locator(`${rowSel} .dd-menu .mi`, { hasText: "Version history" }).first().click();
    await page.waitForSelector(".vh-modal .vh-list .vrow", { timeout: 15000 });
    const vrows = await page.locator(".vh-modal .vh-list .vrow").count();
    step(r, "version history modal lists both versions", vrows === 2 ? "pass" : "fail", `vrows=${vrows}`,
      vrows === 2 ? undefined : await shot(page, "files_history"));

    // The v1 row is the non-current one; its Restore button is the only one rendered.
    await page.locator(".vh-modal .vh-list .vrow:not(.cur) button.btn.btn-secondary", { hasText: "Restore" }).first().click();
    const restored = await pollUntil(
      async () => (await svc.from("file").select("current_version_id").eq("id", fileId).maybeSingle()).data,
      (row) => row?.current_version_id === v1?.id,
      { timeout: 15000, interval: 400, label: "restored to v1" },
    ).then(() => true).catch(() => false);
    step(r, "restore v1 repoints current_version_id", restored ? "pass" : "fail",
      `current -> v1(${v1?.id})`, restored ? undefined : await shot(page, "files_restore"));
    backend(r, {
      query: `file.current_version_id after restore (id ${fileId})`,
      mode: "service-role",
      expected: `current_version_id == v1.id (${v1?.id})`,
      actual: (await svc.from("file").select("current_version_id").eq("id", fileId).maybeSingle()).data?.current_version_id,
      pass: restored,
    });
    r.evidence.screenshots.push(await shot(page, "files_after_restore"));

    // close the modal (Escape) before the row-menu interactions for download/delete
    await page.keyboard.press("Escape");
    await page.waitForSelector(".vh-modal", { state: "detached", timeout: 5000 }).catch(() => {});

    // ---- (5) download -> popup opens a signed storage URL ----
    await page.waitForSelector(rowSel, { timeout: 10000 });
    await openRowMenu(page, rowSel);
    const popupP = page.waitForEvent("popup", { timeout: 15000 });
    await page.locator(`${rowSel} .dd-menu .mi`, { hasText: "Download" }).first().click();
    let popupUrl = "";
    const gotPopup = await popupP.then((p) => { popupUrl = p.url(); return true; }).catch(() => false);
    const signRe = /\/storage\/v1\/object\/sign\/files\/.+\?token=/;
    const urlOk = gotPopup && signRe.test(popupUrl);
    step(r, "download opens a signed storage URL", urlOk ? "pass" : "fail",
      `popup=${gotPopup} url=${popupUrl.slice(0, 120)}`, urlOk ? undefined : await shot(page, "files_download"));
    backend(r, {
      query: "download popup URL matches /storage/v1/object/sign/files/...?token=",
      mode: "service-role",
      expected: "signed files-bucket object URL with token",
      actual: popupUrl ? popupUrl.slice(0, 160) : "(no popup)",
      pass: urlOk,
    });

    // ---- RLS oracle: owner1 can read back their own file + both versions ----
    const sb = await asUser(byKey(meta.account));
    const { data: uFile } = await sb.from("file").select("id, name, current_version_id").eq("id", fileId).maybeSingle();
    const { data: uVers } = await sb.from("file_version").select("id, version_no").eq("file_id", fileId);
    backend(r, {
      query: "owner1 (user-scoped) reads back file + versions under RLS",
      mode: "user-scoped",
      expected: `file visible, name=${newName}, 2 versions, current=v1`,
      actual: `file=${!!uFile?.id} name=${uFile?.name} versions=${uVers?.length ?? 0} current==v1:${uFile?.current_version_id === v1?.id}`,
      pass: !!uFile?.id && uFile.name === newName && (uVers?.length ?? 0) === 2 && uFile.current_version_id === v1?.id,
    });

    // ---- (6) delete via window.confirm -> file + file_version rows gone ----
    await openRowMenu(page, rowSel);
    acceptDialogOnce(page); // window.confirm -> accept
    await page.locator(`${rowSel} .dd-menu .mi.danger`, { hasText: "Delete" }).first().click();

    const deleted = await pollUntil(
      async () => {
        const f = (await svc.from("file").select("id").eq("id", fileId).maybeSingle()).data;
        const vs = (await svc.from("file_version").select("id").eq("file_id", fileId)).data;
        return { fileGone: !f, versGone: (vs ?? []).length === 0 };
      },
      (s) => s.fileGone && s.versGone,
      { timeout: 15000, interval: 400, label: "file + versions deleted" },
    ).then(() => true).catch(() => false);

    const fAfter = (await svc.from("file").select("id").eq("id", fileId).maybeSingle()).data;
    const vAfter = (await svc.from("file_version").select("id").eq("file_id", fileId)).data ?? [];
    step(r, "delete removes the file from the UI", deleted ? "pass" : "fail",
      `fileGone=${!fAfter} versionsGone=${vAfter.length === 0}`, deleted ? undefined : await shot(page, "files_delete"));
    backend(r, {
      query: `file + file_version rows after delete (id ${fileId})`,
      mode: "service-role",
      expected: "file row gone AND 0 file_version rows (cascade)",
      actual: `file=${fAfter ? "present" : "gone"} versions=${vAfter.length}`,
      pass: !fAfter && vAfter.length === 0,
    });

    // mark the file deleted; nothing tagged should leak.
    if (!fAfter) fileId = null;
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "files_error"));
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    await ctx.close();
  }
  return finish(r, bucket);
}

// Open a FileRow's overflow (.dd) menu: click the [data-more] toggle so .dd gains
// .open, then wait for the menu to be actionable.
async function openRowMenu(page, rowSel) {
  const dd = page.locator(`${rowSel} .dd`).first();
  if (!(await dd.evaluate((el) => el.classList.contains("open")).catch(() => false))) {
    await page.locator(`${rowSel} button[data-more]`).first().click();
  }
  await page.waitForSelector(`${rowSel} .dd.open .dd-menu`, { timeout: 5000 });
}
