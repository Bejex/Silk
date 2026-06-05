// RLS NEGATIVE — an Engineering member must NOT see Security-department data.
// As member1 (Engineering):
//   1) user-scoped join task→project_department where pd.department_id = Security → 0 rows,
//      while service() sees the seeded Security tasks (> 0). Empty *because of RLS*, not absence.
//   2) UI: open the ZZTEST project's Security workstream board → no Security task cards render.
// PASS = UI shows nothing for Security AND user-scoped query empty AND service() non-empty.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { deptId } from "../lib/ids.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "rls_eng_vs_security", phase: 0, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const sc = scaffold();
  const securityDeptId = deptId("Security");
  const engDeptId = deptId("Engineering");

  // Same join, two oracles: pd.department_id == Security.
  const securityJoin = (sb) =>
    sb
      .from("task")
      .select("id,key,title,project_department:project_department_id!inner(id,department_id)")
      .eq("project_department.department_id", securityDeptId);

  try {
    // ---------- Backend (ground truth): seeded Security-dept tasks exist ----------
    const { data: svcSec, error: svcErr } = await securityJoin(service());
    const svcCount = svcSec?.length ?? 0;
    backend(r, {
      query: "service-role: task ⋈ project_department where pd.department_id = Security",
      mode: "service-role",
      expected: "> 0 (seeded Security tasks exist)",
      actual: svcErr ? `error: ${svcErr.message}` : `${svcCount} (${(svcSec ?? []).map((t) => t.key).join(", ")})`,
      pass: svcCount > 0,
    });

    // ---------- Backend (RLS): member1 (Engineering) must see ZERO of them ----------
    const sb = await asUser(byKey(meta.account));
    const { data: usrSec, error: usrErr } = await securityJoin(sb);
    const usrCount = usrSec?.length ?? 0;
    backend(r, {
      query: "user-scoped (member1/Eng): task ⋈ project_department where pd.department_id = Security",
      mode: "user-scoped",
      expected: "0 rows (RLS denies cross-dept Security tasks)",
      actual: usrErr ? `error: ${usrErr.message}` : `${usrCount}`,
      pass: !usrErr && usrCount === 0,
    });

    // Isolation proof = empty for the user WHILE present for service. Both must hold together.
    step(
      r,
      "RLS isolation: member1 sees 0 Security tasks while service sees them",
      usrCount === 0 && svcCount > 0 ? "pass" : "fail",
      `user=${usrCount} service=${svcCount}`
    );

    // Positive control: member1 CAN read its own (Engineering) tasks via the same join shape,
    // so the empty Security result is RLS isolation, not a broken/empty query.
    const { data: usrEng } = await sb
      .from("task")
      .select("id,key,project_department:project_department_id!inner(id,department_id)")
      .eq("project_department.department_id", engDeptId);
    step(
      r,
      "control: member1 CAN see Engineering-dept tasks (query shape is valid)",
      (usrEng?.length ?? 0) > 0 ? "pass" : "fail",
      `eng tasks visible=${usrEng?.length ?? 0}`
    );

    // ---------- UI: ZZTEST project Security workstream board ----------
    const secBoardUrl = `/projects/${sc.project.key}/board/${sc.secPd}`;
    await gotoApp(page, secBoardUrl);

    // Board hydrates ("Loading board…") then renders the 4 columns. Wait for columns or loading to settle.
    await page.waitForSelector(".scr-board .proj-tabs", { timeout: 20000 });
    await page
      .waitForFunction(() => !/Loading board/.test(document.querySelector("#board")?.textContent || ""), null, {
        timeout: 20000,
      })
      .catch(() => {});

    const onBoard = await page.locator(".scr-board .proj-tabs .ptab.active").first().textContent();
    step(r, "Security board route loads", /Board/.test(onBoard || "") ? "pass" : "fail", `activeTab=${(onBoard || "").trim()}`);

    // No ZZTEST Security task cards should be present.
    const cardCount = await page.locator("#board .tcard").count();
    // Sum of per-column counters as a second read of the same emptiness.
    const colCounts = await page.locator("#board .col .cn").allTextContents();
    const totalColCount = colCounts.reduce((a, c) => a + (parseInt(c, 10) || 0), 0);

    r.evidence.screenshots.push(await shot(page, "rls_eng_vs_security_secboard"));

    step(
      r,
      "no Security task cards render for member1",
      cardCount === 0 && totalColCount === 0 ? "pass" : "fail",
      `tcards=${cardCount} colCountSum=${totalColCount}`
    );

    // Direct read of THIS board's workstream (secPd) as member1 — must also be empty under RLS.
    const { data: usrPd, error: usrPdErr } = await sb
      .from("task")
      .select("id,key")
      .eq("project_department_id", sc.secPd);
    backend(r, {
      query: `user-scoped (member1/Eng): task where project_department_id = secPd (${sc.secPd})`,
      mode: "user-scoped",
      expected: "0 rows (RLS denies the Security workstream)",
      actual: usrPdErr ? `error: ${usrPdErr.message}` : `${usrPd?.length ?? 0}`,
      pass: !usrPdErr && (usrPd?.length ?? 0) === 0,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "rls_eng_vs_security_error"));
  } finally {
    await ctx.close();
  }
  return finish(r, bucket);
}
