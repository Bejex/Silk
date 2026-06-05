// W4 + mig-38 POSITIVE control — a project boss (owner1, Engineering owner; the
// scaffold project spans Engineering, so is_project_boss(project_id) is true for
// owner1) CAN manage project files via the Files tab.
//
// This is the positive control paired with w4_files_member_denied (a plain member
// must NOT see Rename/Delete and must be RLS-denied on update/delete).
//
//   (1) UI: upload a tagged file via the Files tab (hidden input[type=file]).
//       Assert the new .frow renders, open its "..." (.dd) menu and assert BOTH
//       "Rename" and "Delete" menu items are PRESENT (canManage === true).
//   (2) Multi-version: upload a SECOND version (same name, different content).
//       Assert a .vbadge appears on the row and clicking the row opens the
//       VersionHistoryModal listing 2 versions.
//   (3) BACKEND (the real mig-38 proof): asUser(owner1).from('file')
//       .update({ name }).eq('id', fileId) SUCCEEDS, then .delete() SUCCEEDS;
//       service() confirms the row (and its cascaded versions) are gone.
//
// Additive + tagged: the file basename is a run-unique tagged name (unique index is
// on parent_type+parent_id+lower(name)), so it never collides with seeded files or a
// prior run. Every row created is record()'d for cleanup; the backend delete removes
// the file so nothing tagged leaks.
import fs from "fs";
import os from "os";
import path from "path";
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w4_files_owner_manage", phase: 5, account: "owner1" };

const FIXTURE_V1 = path.resolve(process.cwd(), "e2e/fixtures/media/zztest.txt");
const FIXTURE_V2 = path.resolve(process.cwd(), "e2e/fixtures/media/zztest-v2.txt");

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const svc = service();
  const proj = scaffold().project;

  // Run-unique tagged basename. Two temp copies SHARE this basename: copy A = v1
  // content, copy B = v2 content. Re-uploading the same name versions one logical file.
  const fileName = tag(`${Date.now()} owner-manage.txt`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "silk-w4-"));
  const stageA = path.join(tmpDir, fileName);
  const stageB = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "silk-w4-")), fileName);
  fs.copyFileSync(FIXTURE_V1, stageA);
  fs.copyFileSync(FIXTURE_V2, stageB);

  let fileId = null;
  let v1 = null;
  let v2 = null;

  try {
    await gotoApp(page, `/projects/${proj.key}/files`);
    await page.waitForSelector(".scr-files .files-bar", { timeout: 20000 });
    // .ps-name only renders the real project.name once useProject() resolves; the
    // upload guard early-returns until projectId is non-empty, so wait for it.
    await page.waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, proj.name, { timeout: 25000 });
    step(r, "files tab loads (project resolved)", "pass", `project=${proj.key}`);

    // ---- (1) upload v1 via the hidden input[type=file] ----
    const fileInput = page.locator(".scr-files .files-bar input[type=file]").first();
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
      uploaded ? undefined : await shot(page, "w4_files_owner_upload"));
    if (fileRow) {
      fileId = fileRow.id;
      record("file", fileRow.id, { tag: fileName });
      created(r, "file", fileRow.id, fileName);
    }
    if (!fileId) throw new Error("v1 upload never produced a file row — aborting downstream steps");

    // file row renders in the UI list (past TanStack hydration)
    const rowSel = `.scr-files .frow[data-id="${fileId}"]`;
    const rowVisible = await page
      .waitForSelector(rowSel, { timeout: 30000 })
      .then(() => true)
      .catch(() => false);
    step(r, "new .frow appears in the Files list", rowVisible ? "pass" : "fail",
      `selector=${rowSel}`, rowVisible ? undefined : await shot(page, "w4_files_owner_row"));

    // record the v1 version row (ground truth) for cleanup
    {
      const { data: versions } = await svc.from("file_version").select("*").eq("file_id", fileId).order("version_no");
      v1 = (versions ?? []).find((v) => v.version_no === 1) ?? null;
      if (v1) {
        record("file_version", v1.id, { tag: "v1 " + fileName });
        created(r, "file_version", v1.id, "v1");
        if (v1.storage_path) record("storage.object", v1.storage_path, { tag: "files bucket object v1" });
      }
    }

    // ---- (1b) open the "..." menu and assert BOTH Rename AND Delete are present ----
    await openRowMenu(page, rowSel);
    const renameCount = await page.locator(`${rowSel} .dd.open .dd-menu .mi`, { hasText: "Rename" }).count();
    const deleteCount = await page.locator(`${rowSel} .dd.open .dd-menu .mi.danger`, { hasText: "Delete" }).count();
    r.evidence.screenshots.push(await shot(page, "w4_files_owner_menu"));
    step(r, "owner1 sees Rename in the file menu (canManage)", renameCount === 1 ? "pass" : "fail",
      `Rename items=${renameCount}`);
    step(r, "owner1 sees Delete in the file menu (canManage)", deleteCount === 1 ? "pass" : "fail",
      `Delete items=${deleteCount}`);
    // close the menu before the next interaction
    await page.keyboard.press("Escape");
    await page.waitForSelector(`${rowSel} .dd.open`, { state: "detached", timeout: 4000 }).catch(() => {});

    // ---- (2) upload a SECOND version (same name) -> versionCount 2 ----
    await fileInput.setInputFiles(stageB);
    const versioned = await pollUntil(
      async () => (await svc.from("file_version").select("*").eq("file_id", fileId).order("version_no")).data,
      (rows) => (rows ?? []).length === 2,
      { timeout: 45000, interval: 500, label: "file_version count=2" },
    )
      .then((rows) => {
        v2 = (rows ?? []).find((v) => v.version_no === 2) ?? null;
        return true;
      })
      .catch(() => false);
    if (v2) {
      record("file_version", v2.id, { tag: "v2 " + fileName });
      created(r, "file_version", v2.id, "v2");
      if (v2.storage_path) record("storage.object", v2.storage_path, { tag: "files bucket object v2" });
    }
    step(r, "second upload creates a 2nd version (backend)", versioned ? "pass" : "fail",
      `v2=${!!v2}`, versioned ? undefined : await shot(page, "w4_files_owner_v2"));

    // the version badge (.vbadge) renders once versionCount > 1 (TanStack refetch)
    const badgeVisible = await page
      .waitForSelector(`${rowSel} .vbadge`, { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    const badgeText = badgeVisible
      ? (await page.locator(`${rowSel} .vbadge`).first().textContent())?.trim()
      : "(none)";
    step(r, "version badge (.vbadge) appears on the row", badgeVisible ? "pass" : "fail",
      `badge=${badgeText}`, badgeVisible ? undefined : await shot(page, "w4_files_owner_badge"));

    // ---- (2b) clicking the row opens the VersionHistoryModal with 2 versions ----
    // Click the name cell (the .frow-act / .vbadge stop propagation; the bare row
    // fires onOpen, which opens the modal only when versionCount > 1).
    await page.locator(`${rowSel} .fname-txt`).first().click();
    const modalOpen = await page
      .waitForSelector(".scr-files .vh-modal .vh-list .vrow", { timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    const vrows = modalOpen ? await page.locator(".scr-files .vh-modal .vh-list .vrow").count() : 0;
    r.evidence.screenshots.push(await shot(page, "w4_files_owner_history"));
    step(r, "row click opens VersionHistoryModal listing 2 versions", modalOpen && vrows === 2 ? "pass" : "fail",
      `modal=${modalOpen} vrows=${vrows}`, modalOpen && vrows === 2 ? undefined : await shot(page, "w4_files_owner_modal"));
    // close the modal
    await page.keyboard.press("Escape");
    await page.waitForSelector(".vh-modal", { state: "detached", timeout: 5000 }).catch(() => {});

    // ---- (3) BACKEND mig-38 proof: owner1 (user-scoped) CAN update then delete ----
    const sb = await asUser(byKey(meta.account));

    // UPDATE (rename) under RLS — should SUCCEED for a project boss.
    const renamed = tag("owner-renamed.txt");
    const { data: updData, error: updErr } = await sb
      .from("file")
      .update({ name: renamed })
      .eq("id", fileId)
      .select("id, name")
      .maybeSingle();
    const updateOk = !updErr && updData?.name === renamed;
    backend(r, {
      query: `owner1 (user-scoped) UPDATE file ${fileId} name -> ${renamed} (mig-38 file_update)`,
      mode: "user-scoped",
      expected: "ALLOWED — owner1 is is_project_boss(project_id); row.name updated",
      actual: updErr ? `denied: ${updErr.message}` : `name=${updData?.name}`,
      pass: updateOk,
    });
    step(r, "owner1 UPDATE (rename) file succeeds under RLS", updateOk ? "pass" : "fail",
      updErr ? updErr.message : `name=${updData?.name}`);

    // service() ground truth: the rename actually persisted.
    const { data: svcAfterRename } = await svc.from("file").select("name").eq("id", fileId).maybeSingle();
    backend(r, {
      query: `service confirms rename persisted (file ${fileId})`,
      mode: "service-role",
      expected: `name=${renamed}`,
      actual: svcAfterRename?.name ?? "(gone)",
      pass: svcAfterRename?.name === renamed,
    });

    // DELETE under RLS — should SUCCEED for a project boss.
    const { error: delErr } = await sb.from("file").delete().eq("id", fileId);
    const deleteRpcOk = !delErr;
    backend(r, {
      query: `owner1 (user-scoped) DELETE file ${fileId} (mig-38 file_delete)`,
      mode: "user-scoped",
      expected: "ALLOWED — owner1 is is_project_boss(project_id); delete returns no error",
      actual: delErr ? `denied: ${delErr.message}` : "deleted (no error)",
      pass: deleteRpcOk,
    });
    step(r, "owner1 DELETE file succeeds under RLS", deleteRpcOk ? "pass" : "fail",
      delErr ? delErr.message : "no error");

    // service() ground truth: file row + cascaded versions are gone.
    const gone = await pollUntil(
      async () => {
        const f = (await svc.from("file").select("id").eq("id", fileId).maybeSingle()).data;
        const vs = (await svc.from("file_version").select("id").eq("file_id", fileId)).data;
        return { fileGone: !f, versGone: (vs ?? []).length === 0 };
      },
      (s) => s.fileGone && s.versGone,
      { timeout: 15000, interval: 400, label: "file + versions gone" },
    ).then(() => true).catch(() => false);
    const fAfter = (await svc.from("file").select("id").eq("id", fileId).maybeSingle()).data;
    const vAfter = (await svc.from("file_version").select("id").eq("file_id", fileId)).data ?? [];
    backend(r, {
      query: `service confirms file + file_version gone after owner1 delete (id ${fileId})`,
      mode: "service-role",
      expected: "file row gone AND 0 file_version rows (cascade)",
      actual: `file=${fAfter ? "present" : "gone"} versions=${vAfter.length}`,
      pass: gone && !fAfter && vAfter.length === 0,
    });
    step(r, "service confirms file row removed (mig-38 positive control)", gone ? "pass" : "fail",
      `fileGone=${!fAfter} versionsGone=${vAfter.length === 0}`);

    // the file (and versions) are deleted; nothing tagged leaks.
    if (!fAfter) fileId = null;
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w4_files_owner_error"));
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    await ctx.close();
  }
  return finish(r, bucket);
}

// Open a FileRow's overflow (.dd) menu: click [data-more] so .dd gains .open,
// then wait for the menu to be actionable.
async function openRowMenu(page, rowSel) {
  const dd = page.locator(`${rowSel} .dd`).first();
  if (!(await dd.evaluate((el) => el.classList.contains("open")).catch(() => false))) {
    await page.locator(`${rowSel} button[data-more]`).first().click();
  }
  await page.waitForSelector(`${rowSel} .dd.open .dd-menu`, { timeout: 5000 });
}
