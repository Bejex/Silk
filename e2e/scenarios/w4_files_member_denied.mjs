// W4 + mig-38 NEGATIVE — Files management must be DENIED for a non-boss member.
//
// canManage (app/(app)/projects/[key]/files/page.tsx) = admin OR Owner/PM of any
// department on this project. member1 is a plain Engineering MEMBER (orgRole member,
// deptRole member) → canManage === false. The file_update / file_delete RLS policies
// (migration 38, is_project_boss) deny member1 on a project-scoped file they didn't
// create. So:
//   Setup (owner1 = Eng boss): allocate_file_version(project) + storage upload → a
//     tagged, project-scoped file exists (created_by = owner1, project_id set).
//   UI (member1): open the file's "…" menu → Rename + Delete items ABSENT,
//     Download + Version history PRESENT.
//   BACKEND negative (member1, RLS): update name → 0 rows / denied;
//     delete → 0 rows / denied; service() positive control: the file still exists
//     with its ORIGINAL name.
//
// PASS = manage affordances absent in the row menu AND member1's update+delete are
// no-ops/denied AND service() confirms the untouched file (positive control). A P1
// product bug if the member can rename or delete.
import { Buffer } from "node:buffer";
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { tag } from "../lib/tag.mjs";
import { profileId } from "../lib/ids.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "w4_files_member_denied", phase: 5, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const sc = scaffold();
  const proj = sc.project;
  const svc = service();

  // Run-unique, tagged basename (unique index is parent_type+parent_id+lower(name)).
  const fileName = tag(`${Date.now()} memberdenied.txt`);
  const fileBytes = Buffer.from("hello world", "utf8"); // 11 bytes (p_size:11)

  let fileId = null;
  let v1StoragePath = null;

  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  try {
    // ---- Setup: owner1 (Eng boss) allocates a project-scoped file + uploads bytes. ----
    const ownerSb = await asUser(byKey("owner1"));

    // Ground-truth org id (needed for the participation task insert).
    const { data: pjRow } = await svc.from("project").select("org_id").eq("id", proj.id).single();
    const orgId = pjRow?.org_id;

    // member1 (plain Eng member) can only SEE the project (and thus the Files tab) if
    // they PARTICIPATE in it (migration 35: can_see_project — pm/member need a
    // project_participant row). owner1 (Eng boss) creates a tagged Eng-workstream task
    // ASSIGNED to member1; the participation trigger then materializes member1's
    // visibility. This does NOT grant manage rights — member1 stays a non-boss member,
    // so canManage/file_update/file_delete are still false. Additive + tagged + recorded.
    const taskTitle = tag("member-participation");
    const { data: pTask, error: tErr } = await ownerSb
      .from("task")
      .insert({
        org_id: orgId,
        project_id: proj.id,
        project_department_id: sc.engPd,
        key: "",
        title: taskTitle,
        status: "todo",
        assignee_id: profileId("member1@silk.test"),
        reporter_id: profileId("owner1@silk.test"),
      })
      .select("id")
      .maybeSingle();
    if (tErr || !pTask?.id) {
      step(r, "setup: owner1 creates Eng task assigned to member1 (participation)", "fail",
        tErr?.message ?? "no row", await shot(page, "w4_files_member_denied_setup"));
      return finish(r, bucket);
    }
    record("task", pTask.id, { tag: taskTitle });
    created(r, "task", pTask.id, taskTitle);
    step(r, "setup: member1 made a project participant via assigned Eng task", "pass",
      `task=${pTask.id} assignee=member1`);

    const { data: version, error: allocErr } = await ownerSb.rpc("allocate_file_version", {
      p_parent_type: "project",
      p_parent_id: proj.id,
      p_project_id: proj.id,
      p_name: fileName,
      p_size: 11,
      p_mime: "text/plain",
    });
    if (allocErr || !version?.storage_path) {
      step(r, "setup: owner1 allocate_file_version", "fail", allocErr?.message ?? "no storage_path",
        await shot(page, "w4_files_member_denied_setup"));
      return finish(r, bucket);
    }
    v1StoragePath = version.storage_path;
    const { error: upErr } = await ownerSb.storage
      .from("files")
      .upload(version.storage_path, fileBytes, { contentType: "text/plain", upsert: false });
    if (upErr) {
      step(r, "setup: owner1 storage upload", "fail", upErr.message,
        await shot(page, "w4_files_member_denied_setup"));
      return finish(r, bucket);
    }

    // Resolve the file row (ground truth) so we can record() it and assert later.
    const fileRow = await pollUntil(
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
      { timeout: 30000, interval: 400, label: "file row" },
    ).catch(() => null);

    if (!fileRow?.id) {
      step(r, "setup: file row exists with project_id set", "fail", `name=${fileName}`,
        await shot(page, "w4_files_member_denied_setup"));
      return finish(r, bucket);
    }
    fileId = fileRow.id;
    record("file", fileId, { tag: fileName });
    created(r, "file", fileId, fileName);
    // also record the version + storage object for cleanup
    const { data: v1 } = await svc.from("file_version").select("id, storage_path").eq("file_id", fileId).order("version_no").maybeSingle();
    if (v1?.id) record("file_version", v1.id, { tag: "v1 " + fileName });
    if (v1StoragePath) record("storage.object", v1StoragePath, { tag: "files bucket object v1" });

    step(r, "setup: owner1 created a project-scoped file", "pass",
      `file=${fileId} project_id=${fileRow.project_id} created_by==owner1:${fileRow.created_by === profileId("owner1@silk.test")}`);

    // ---- UI: member1 opens the project Files tab and the row's "…" menu. ----
    await gotoApp(page, `/projects/${proj.key}/files`);
    await page.waitForSelector(".scr-files .files-bar", { timeout: 20000 });
    // Files page resolves project async; .ps-name renders only once useProject() resolves.
    await page.waitForFunction((nm) => document.querySelector(".ps-name")?.textContent?.trim() === nm, proj.name, { timeout: 25000 }).catch(() => {});

    const rowSel = `.scr-files .frow[data-id="${fileId}"]`;
    const rowVisible = await page.waitForSelector(rowSel, { timeout: 30000 }).then(() => true).catch(() => false);
    step(r, "member1 can SEE the file in the Files tab (read RLS allows)", rowVisible ? "pass" : "fail",
      `row[data-id=${fileId}] present=${rowVisible}`, rowVisible ? undefined : await shot(page, "w4_files_member_denied_norow"));

    if (rowVisible) {
      // Open the row's overflow (.dd) menu.
      await page.locator(`${rowSel} button[data-more]`).first().click();
      await page.waitForSelector(`${rowSel} .dd.open .dd-menu`, { timeout: 5000 });

      const menuSel = `${rowSel} .dd.open .dd-menu`;
      const downloadCount = await page.locator(`${menuSel} .mi`, { hasText: "Download" }).count();
      const historyCount = await page.locator(`${menuSel} .mi`, { hasText: "Version history" }).count();
      const renameCount = await page.locator(`${menuSel} .mi`, { hasText: "Rename" }).count();
      const deleteCount = await page.locator(`${menuSel} .mi.danger`, { hasText: "Delete" }).count();

      r.evidence.screenshots.push(await shot(page, "w4_files_member_denied_menu"));

      step(r, "Download item PRESENT in member menu", downloadCount === 1 ? "pass" : "fail",
        `Download items=${downloadCount}`);
      step(r, "Version history item PRESENT in member menu", historyCount === 1 ? "pass" : "fail",
        `Version history items=${historyCount}`);
      step(r, "Rename item ABSENT for member (canManage false)", renameCount === 0 ? "pass" : "fail",
        `Rename items=${renameCount} (expected 0)`);
      step(r, "Delete item ABSENT for member (canManage false)", deleteCount === 0 ? "pass" : "fail",
        `Delete items=${deleteCount} (expected 0)`);
    }

    // ---- BACKEND negative: member1 update + delete under RLS must be no-ops. ----
    const memberSb = await asUser(byKey("member1"));
    const haxName = tag("hax");

    const { data: updRows, error: updErr } = await memberSb
      .from("file")
      .update({ name: haxName })
      .eq("id", fileId)
      .select("id");
    const updateDenied = !!updErr || (updRows ?? []).length === 0;
    backend(r, {
      query: `member1 UPDATE file.name='${haxName}' WHERE id=${fileId}`,
      mode: "user-scoped",
      expected: "denied / 0 rows (file_update RLS: not admin, not project boss)",
      actual: updErr ? `error: ${updErr.message}` : `rows affected=${(updRows ?? []).length}`,
      pass: updateDenied,
    });
    step(r, "member1 rename (UPDATE) denied / no-op", updateDenied ? "pass" : "fail",
      updErr ? updErr.message : `rows=${(updRows ?? []).length}`);

    const { data: delRows, error: delErr } = await memberSb
      .from("file")
      .delete()
      .eq("id", fileId)
      .select("id");
    const deleteDenied = !!delErr || (delRows ?? []).length === 0;
    backend(r, {
      query: `member1 DELETE file WHERE id=${fileId}`,
      mode: "user-scoped",
      expected: "denied / 0 rows (file_delete RLS: not admin, not project boss)",
      actual: delErr ? `error: ${delErr.message}` : `rows affected=${(delRows ?? []).length}`,
      pass: deleteDenied,
    });
    step(r, "member1 delete denied / no-op", deleteDenied ? "pass" : "fail",
      delErr ? delErr.message : `rows=${(delRows ?? []).length}`);

    // ---- Positive control: service() confirms the file still exists, ORIGINAL name. ----
    const { data: after } = await svc.from("file").select("id, name").eq("id", fileId).maybeSingle();
    const intact = !!after?.id && after.name === fileName;
    backend(r, {
      query: `service() select file ${fileId} after member1's denied ops`,
      mode: "service-role",
      expected: `file present, name=${fileName} (unchanged, NOT renamed to ${haxName}, NOT deleted)`,
      actual: after?.id ? `present name=${after.name}` : "GONE",
      pass: intact,
    });
    step(r, "positive control: file intact with original name", intact ? "pass" : "fail",
      after?.id ? `name=${after.name}` : "file was deleted!");

    // ---- Positive control 2: owner1 (a project boss) CAN read & manage-path it. ----
    // (asserts RLS isn't just denying everyone — owner1 update succeeds, then revert.)
    const probeName = tag("ownerprobe");
    const { data: ownerUpd } = await ownerSb.from("file").update({ name: probeName }).eq("id", fileId).select("id, name");
    const ownerCanManage = (ownerUpd ?? []).length === 1 && ownerUpd[0].name === probeName;
    if (ownerCanManage) {
      // revert so the file keeps its tagged original name for cleanup.
      await ownerSb.from("file").update({ name: fileName }).eq("id", fileId);
    }
    backend(r, {
      query: `owner1 (project boss) UPDATE file.name WHERE id=${fileId} (positive control)`,
      mode: "user-scoped",
      expected: "owner1 CAN rename (is_project_boss true) — proves the policy isn't deny-all",
      actual: ownerCanManage ? "owner1 rename succeeded (then reverted)" : `rows=${(ownerUpd ?? []).length}`,
      pass: ownerCanManage,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "w4_files_member_denied_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
