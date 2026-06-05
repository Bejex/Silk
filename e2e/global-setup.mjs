// Phase 0 bootstrap: assign a run id, log in all accounts (cache storageState), resolve runtime IDs.
import fs from "fs";
import path from "path";
import { E2E_DIR, AUTH_DIR, FIXTURES_DIR, ensureDir, setRunId } from "./lib/paths.mjs";
import { ACCOUNTS } from "./fixtures/accounts.mjs";
import { loginAndSave } from "./lib/auth.mjs";
import { service } from "./lib/db.mjs";
import { ORG_ID } from "./lib/env.mjs";

const runId = process.env.RUN_ID || ("R" + new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14));
setRunId(runId);
process.env.RUN_ID = runId;
console.log("RUN_ID:", runId);

ensureDir(AUTH_DIR);
ensureDir(FIXTURES_DIR);

// 1) Log in every account (sequential to avoid GoTrue rate spikes).
const results = [];
for (const a of ACCOUNTS) {
  try {
    const r = await loginAndSave(a);
    results.push(r);
    console.log("  login ok:", a.key.padEnd(13), "->", r.url);
  } catch (e) {
    results.push({ key: a.key, ok: false, error: String(e.message || e) });
    console.log("  login FAIL:", a.key.padEnd(13), e.message);
  }
}
fs.writeFileSync(path.join(FIXTURES_DIR, "login-results.json"), JSON.stringify(results, null, 2));

// 2) Resolve runtime IDs (service role).
const svc = service();
const { data: profs, error: pErr } = await svc.from("profile").select("id,email,full_name,org_role").or("email.like.%@silk.test,email.eq.dana@northwind.co");
const { data: depts, error: dErr } = await svc.from("department").select("id,name").eq("org_id", ORG_ID);
if (pErr) console.log("  profile resolve error:", pErr.message);
if (dErr) console.log("  dept resolve error:", dErr.message);

const idsObj = {
  runId,
  org: ORG_ID,
  profiles: Object.fromEntries((profs || []).map((p) => [p.email, p.id])),
  depts: Object.fromEntries((depts || []).map((d) => [d.name, d.id])),
};
fs.writeFileSync(path.join(FIXTURES_DIR, "ids.json"), JSON.stringify(idsObj, null, 2));
console.log(`  resolved ${Object.keys(idsObj.profiles).length} profiles, ${Object.keys(idsObj.depts).length} departments`);

const ok = results.filter((r) => r.ok).length;
console.log(`\nLOGIN SUMMARY: ${ok}/${ACCOUNTS.length} succeeded`);
if (ok < ACCOUNTS.length) process.exitCode = 1;
