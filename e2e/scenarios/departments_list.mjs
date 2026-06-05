// Scenario: departments_list (admin1)
// Exercises the Departments admin screen end-to-end:
//   1) the 12 seeded departments render in the master list
//   2) create a tagged department via the create modal, confirm the row via service()
//   3) add member2 to the new dept as 'member', confirm the department_member row
//   4) remove that member from the new dept, confirm the row is gone
// Additive only: never touches seeded departments/members; leaves the new dept for cleanup.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { service } from "../lib/db.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { pollUntil } from "../lib/waits.mjs";

export const meta = { name: "departments_list", phase: 0, account: "admin1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const deptName = tag("Dept");
  const member2Id = profileId("member2@silk.test");
  let newDeptId = null;

  try {
    // --- 1) seeded departments render -------------------------------------
    await gotoApp(page, "/departments");
    await page.waitForSelector(".scr-departments .dadmin-list .dl-rows", { timeout: 20000 });
    // The list shows "Loading departments…" until TanStack Query resolves.
    await page.waitForFunction(
      () => !/Loading departments/.test(document.querySelector(".dl-rows")?.textContent || ""),
      null,
      { timeout: 20000 }
    ).catch(() => {});
    await page.waitForSelector(".dadmin-list .drow", { timeout: 20000 });

    const seededCount = await page.locator(".dadmin-list .drow").count();
    step(r, "12 seeded departments render", seededCount === 12 ? "pass" : "fail", `rows=${seededCount}`);
    r.evidence.screenshots.push(await shot(page, "departments_list"));

    // Ground truth: exactly 12 departments exist before we add ours.
    const { data: deptsBefore } = await service().from("department").select("id, name");
    backend(r, {
      query: "select count(*) department (service) before create",
      mode: "service-role",
      expected: "12",
      actual: `${deptsBefore?.length ?? 0}`,
      pass: (deptsBefore?.length ?? 0) === 12,
    });

    // --- 2) create a tagged department via the modal ----------------------
    await page.locator(".topbar.scr-departments .btn-primary").click();
    await page.waitForSelector(".backdrop.show .cmodal", { timeout: 10000 });
    await page.fill("#cm-name", deptName);
    // Pick a non-default color + icon to exercise the appearance pickers.
    await page.locator(".cmodal .swatches2 .sw2").nth(3).click();
    await page.locator(".cmodal .icons2 .ic2").nth(4).click();
    await page.locator(".cmodal .cm-foot .btn-primary").click();

    // Modal closes and the list refetches with the new row.
    await page.waitForSelector(".backdrop.show .cmodal", { state: "detached", timeout: 10000 });

    // Backend (ground truth): the department landed with our tagged name.
    const createdDept = await pollUntil(
      async () => {
        const { data } = await service().from("department").select("id, name, icon, color").eq("name", deptName).maybeSingle();
        return data;
      },
      (d) => !!d?.id,
      { timeout: 15000, interval: 500, label: "department row by tagged name" }
    ).catch(() => null);

    if (createdDept?.id) {
      newDeptId = createdDept.id;
      record("department", newDeptId, { name: deptName });
      created(r, "department", newDeptId, deptName);
    }
    step(r, "create department via modal", createdDept?.id ? "pass" : "fail", `id=${createdDept?.id ?? "none"} name=${deptName}`);
    backend(r, {
      query: `select * from department where name = '${deptName}' (service)`,
      mode: "service-role",
      expected: `1 row named ${deptName}`,
      actual: createdDept?.id ? `id=${createdDept.id} icon=${createdDept.icon} color=${createdDept.color}` : "0 rows",
      pass: !!createdDept?.id,
    });

    // The new department should be auto-selected (page sets selId on create).
    await page.waitForFunction(
      (nm) => (document.querySelector(".dadmin-detail .dd-head .nm")?.textContent || "").includes(nm),
      deptName,
      { timeout: 15000 }
    ).catch(() => {});
    const detailName = (await page.locator(".dadmin-detail .dd-head .nm").first().textContent())?.trim();
    step(r, "new dept selected in detail pane", detailName === deptName ? "pass" : "fail", `detail=${detailName}`);

    // --- 3) add member2 as 'member' ---------------------------------------
    // The add-member picker is a <select> of org users not already in the dept; select by profile-id value.
    await page.waitForSelector(".dadmin-detail .addmem .sel-wrap select", { timeout: 10000 });
    await page.selectOption(".dadmin-detail .addmem .sel-wrap select", member2Id);
    await page.selectOption(".dadmin-detail .addmem select.role", "member");
    await page.locator(".dadmin-detail .addmem .btn-primary").click();

    // Backend: the department_member row for member2 in our new dept exists.
    const addedMember = await pollUntil(
      async () => {
        const { data } = await service()
          .from("department_member")
          .select("id, department_id, profile_id, dept_role")
          .eq("department_id", newDeptId)
          .eq("profile_id", member2Id)
          .maybeSingle();
        return data;
      },
      (m) => !!m?.id,
      { timeout: 15000, interval: 500, label: "department_member row for member2" }
    ).catch(() => null);

    if (addedMember?.id) {
      record("department_member", addedMember.id, { profile_id: member2Id, department_id: newDeptId });
      created(r, "department_member", addedMember.id, deptName);
    }
    step(r, "add member2 to new dept", addedMember?.id ? "pass" : "fail",
      `id=${addedMember?.id ?? "none"} role=${addedMember?.dept_role ?? "—"}`);
    backend(r, {
      query: `select * from department_member where department_id=<new> and profile_id=member2 (service)`,
      mode: "service-role",
      expected: "1 row, dept_role=member",
      actual: addedMember?.id ? `id=${addedMember.id} role=${addedMember.dept_role}` : "0 rows",
      pass: !!addedMember?.id && addedMember.dept_role === "member",
    });

    // UI reflects the new member row (matched by email).
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll(".dadmin-detail .mtable .mt-email"))
        .some((el) => (el.textContent || "").includes("member2@silk.test")),
      null,
      { timeout: 15000 }
    ).catch(() => {});
    const memberRowVisible = await page.locator(".dadmin-detail .mtable .mt-row", { hasText: "member2@silk.test" }).count();
    step(r, "member2 row visible in members table", memberRowVisible > 0 ? "pass" : "fail", `rows=${memberRowVisible}`);
    r.evidence.screenshots.push(await shot(page, "departments_member_added"));

    // --- 4) remove that member --------------------------------------------
    // Click the remove (x) button on member2's row specifically.
    const member2Row = page.locator(".dadmin-detail .mtable .mt-row", { hasText: "member2@silk.test" }).first();
    await member2Row.locator(".mt-rm").click();

    // Backend: the row we created is gone (and only that row).
    const removed = await pollUntil(
      async () => {
        const { data } = await service()
          .from("department_member")
          .select("id")
          .eq("department_id", newDeptId)
          .eq("profile_id", member2Id);
        return data;
      },
      (rows) => Array.isArray(rows) && rows.length === 0,
      { timeout: 15000, interval: 500, label: "department_member removed" }
    ).catch(() => null);

    const removedOk = Array.isArray(removed) && removed.length === 0;
    step(r, "remove member2 from new dept", removedOk ? "pass" : "fail",
      `remaining rows=${Array.isArray(removed) ? removed.length : "timeout"}`);
    backend(r, {
      query: `select count(*) department_member where department_id=<new> and profile_id=member2 (service)`,
      mode: "service-role",
      expected: "0",
      actual: `${Array.isArray(removed) ? removed.length : "timeout"}`,
      pass: removedOk,
    });

    // UI no longer shows the member row.
    await page.waitForFunction(
      () => !Array.from(document.querySelectorAll(".dadmin-detail .mtable .mt-email"))
        .some((el) => (el.textContent || "").includes("member2@silk.test")),
      null,
      { timeout: 15000 }
    ).catch(() => {});
    const stillVisible = await page.locator(".dadmin-detail .mtable .mt-row", { hasText: "member2@silk.test" }).count();
    step(r, "member2 row removed from table", stillVisible === 0 ? "pass" : "fail", `rows=${stillVisible}`);

    // Safety: seeded departments untouched (still 12 of them besides ours).
    const { data: deptsAfter } = await service().from("department").select("id").neq("id", newDeptId ?? "00000000-0000-0000-0000-000000000000");
    backend(r, {
      query: "select count(*) department excluding new (service)",
      mode: "service-role",
      expected: "12 seeded untouched",
      actual: `${deptsAfter?.length ?? 0}`,
      pass: (deptsAfter?.length ?? 0) === 12,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "departments_list_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
