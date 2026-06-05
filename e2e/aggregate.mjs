// Aggregate all scenario result JSONs into a pass/fail matrix + bug list. `node e2e/aggregate.mjs`
import fs from "fs";
import path from "path";
import { runDir } from "./lib/artifacts.mjs";

const dir = path.join(runDir(), "results");
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
const rows = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).sort((a, b) => (a.phase - b.phase) || a.scenario.localeCompare(b.scenario));

let pass = 0, fail = 0;
const bugs = [];
console.log("\n================ E2E RESULTS MATRIX ================");
console.log("STATUS  PH  SCENARIO                      STEPS    BACKEND  ACCOUNT");
for (const r of rows) {
  const steps = `${r.steps.filter((s) => s.status === "pass").length}/${r.steps.length}`;
  const be = `${r.backend.filter((b) => b.pass).length}/${r.backend.length}`;
  const mark = r.status === "pass" ? "PASS" : "FAIL";
  if (r.status === "pass") pass++; else fail++;
  console.log(
    `${mark.padEnd(6)}  ${String(r.phase ?? "").padEnd(2)}  ${r.scenario.padEnd(28)}  ${steps.padEnd(7)}  ${be.padEnd(7)}  ${Array.isArray(r.account) ? r.account.join("+") : r.account}`
  );
  for (const s of r.steps.filter((s) => s.status === "fail")) bugs.push(`  [${r.scenario}] step FAILED: ${s.name} — ${s.detail ?? ""}`);
  for (const b of r.backend.filter((b) => !b.pass)) bugs.push(`  [${r.scenario}] backend MISMATCH: ${b.query} — expected ${b.expected}, got ${b.actual}`);
}
console.log("---------------------------------------------------");
console.log(`TOTAL: ${rows.length} scenarios — ${pass} pass, ${fail} fail`);
if (bugs.length) {
  console.log("\n================ FAILED ASSERTIONS ================");
  bugs.forEach((b) => console.log(b));
}

// Surface console/page errors captured during runs (often real app warnings/bugs).
console.log("\n================ CONSOLE/PAGE ERRORS (per scenario) ================");
for (const r of rows) {
  const ce = (r.evidence?.consoleErrors || []).length;
  const pe = (r.evidence?.pageErrors || []).length;
  const fr = (r.evidence?.failedResponses || []).length;
  if (ce || pe || fr) console.log(`  ${r.scenario}: ${ce} console-error, ${pe} page-error, ${fr} failed-response`);
}
console.log("");
