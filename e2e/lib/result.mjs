import fs from "fs";
import path from "path";
import { runDir } from "./artifacts.mjs";
import { ensureDir } from "./paths.mjs";

export function newResult(scenario, account, phase) {
  return {
    scenario, account, phase,
    status: "pass",
    startedAt: new Date().toISOString(),
    durationMs: 0,
    steps: [],
    backend: [],
    evidence: { screenshots: [], consoleErrors: [], pageErrors: [], failedResponses: [] },
    createdRows: [],
    _t0: Date.now(),
  };
}

export function step(r, name, status, detail, screenshot) {
  r.steps.push({ name, status, detail: detail ? String(detail).slice(0, 500) : undefined, screenshot });
  if (screenshot) r.evidence.screenshots.push(screenshot);
  if (status === "fail") r.status = "fail";
}

// Record a backend assertion. mode: "service-role" (ground truth) | "user-scoped" (RLS oracle).
export function backend(r, { query, mode, expected, actual, pass }) {
  r.backend.push({ query, mode, expected: String(expected), actual: String(actual), pass });
  if (!pass) r.status = "fail";
}

export function created(r, table, id, tagValue) { r.createdRows.push({ table, id, tag: tagValue }); }

export function finish(r, bucket) {
  if (bucket) {
    r.evidence.consoleErrors = bucket.consoleErrors;
    r.evidence.pageErrors = bucket.pageErrors;
    r.evidence.failedResponses = bucket.failedResponses;
  }
  r.durationMs = Date.now() - r._t0;
  delete r._t0;
  const dir = ensureDir(path.join(runDir(), "results"));
  fs.writeFileSync(path.join(dir, r.scenario.replace(/[^a-z0-9._-]+/gi, "_") + ".json"), JSON.stringify(r, null, 2));
  const tag = r.status === "pass" ? "PASS" : "FAIL";
  console.log(`[${tag}] ${r.scenario} (${r.steps.filter((s) => s.status === "pass").length}/${r.steps.length} steps, ${r.backend.filter((b) => b.pass).length}/${r.backend.length} backend)`);
  return r;
}
