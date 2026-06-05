// Phase 1: create the ZZTEST cross-dept scaffold (additive, tagged). Everything created is recorded
// in the run manifest so cleanup can target exactly these rows. Seeded rows are never touched.
import fs from "fs";
import path from "path";
import { asUser, service } from "./lib/db.mjs";
import { byKey } from "./fixtures/accounts.mjs";
import { deptId } from "./lib/ids.mjs";
import { tag } from "./lib/tag.mjs";
import { record } from "./lib/manifest.mjs";
import { runDir } from "./lib/artifacts.mjs";
import { ORG_ID } from "./lib/env.mjs";

const engId = deptId("Engineering");
const secId = deptId("Security");

// 1) Create the project as an admin (create_project is shareholder/admin-gated).
const admin = await asUser(byKey("admin1"));
const { data: proj, error: pErr } = await admin.rpc("create_project", {
  payload: {
    name: tag("CrossDept"),
    description: "ZZTEST E2E scaffold — Engineering -> Security approval gate.",
    departments: [
      { department_id: engId, stage_index: 0 },
      { department_id: secId, stage_index: 1 },
    ],
    edges: [{ from_department_id: engId, to_department_id: secId, kind: "approval" }],
  },
});
if (pErr) throw new Error("create_project failed: " + pErr.message);
record("project", proj.id, { key: proj.key, name: proj.name });
console.log("project:", proj.key, proj.id);

// 2) Read back workstreams (project_department) + edge ids via service role.
const svc = service();
const { data: pds } = await svc.from("project_department").select("id,department_id,is_milestone").eq("project_id", proj.id);
const engPd = pds.find((p) => p.department_id === engId);
const secPd = pds.find((p) => p.department_id === secId);
pds.forEach((p) => record("project_department", p.id));
const { data: edges } = await svc.from("workstream_edge").select("id").eq("project_id", proj.id);
(edges || []).forEach((e) => record("workstream_edge", e.id));
console.log("workstreams:", { engPd: engPd?.id, secPd: secPd?.id, edges: edges?.length });

// 3) Two tasks in the Engineering workstream, created by owner1 (Eng boss) — exercises can_write_workstream.
const owner1 = await asUser(byKey("owner1"));
const { data: rid } = await owner1.rpc("current_profile_id");
async function addTask(title, status) {
  const { data, error } = await owner1
    .from("task")
    .insert({ org_id: ORG_ID, project_id: proj.id, project_department_id: engPd.id, key: "", title: tag(title), status, reporter_id: rid })
    .select()
    .maybeSingle();
  if (error) throw new Error(`task insert (${title}) failed: ${error.message}`);
  record("task", data.id, { key: data.key, title: data.title });
  console.log("task:", data.key, status, JSON.stringify(data.title));
  return data;
}
const tA = await addTask("Task A", "todo");
const tB = await addTask("Task B", "doing");

// 4) Persist a scaffold descriptor for scenarios to consume.
const scaffold = {
  runId: proj.org_id ? undefined : undefined, // (runId lives in ids.json)
  project: { id: proj.id, key: proj.key, name: proj.name },
  engPd: engPd.id,
  secPd: secPd.id,
  engDept: engId,
  secDept: secId,
  tasks: { A: { id: tA.id, key: tA.key }, B: { id: tB.id, key: tB.key } },
};
fs.writeFileSync(path.join(runDir(), "scaffold.json"), JSON.stringify(scaffold, null, 2));
console.log("\nscaffold written:", path.join(runDir(), "scaffold.json"));
console.log(JSON.stringify(scaffold, null, 2));
