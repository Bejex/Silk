// Phase 5 cleanup. DRY-RUN by default: prints exactly what WOULD be deleted.
// Run `node e2e/scripts/cleanup.mjs --apply` ONLY after explicit user approval.
// Every delete is scoped to ids recorded in this run's manifest (children first), with a
// belt-and-suspenders guard that refuses any seeded 00000000-... id.
import { service } from "../lib/db.mjs";
import { readManifest } from "../lib/manifest.mjs";

const APPLY = process.argv.includes("--apply");
const svc = service();
const man = readManifest();

const idsFor = (table) => [...new Set(man.filter((m) => m.table === table).map((m) => m.id))].filter((id) => id && !id.startsWith("00000000-"));
const G = {
  project: idsFor("project"),
  project_department: idsFor("project_department"),
  workstream_edge: idsFor("workstream_edge"),
  task: idsFor("task"),
  file: idsFor("file"),
  handoff: idsFor("handoff"),
  message: idsFor("message"),
  conversation: idsFor("conversation"),
  meeting: idsFor("meeting"),
  department: idsFor("department"),
  department_member: idsFor("department_member"),
  notification_preference: idsFor("notification_preference"),
};

console.log("Manifest summary:");
for (const [k, v] of Object.entries(G)) if (v.length) console.log(`  ${k}: ${v.length}`);

// Collect storage object paths for recorded files (delete bytes before rows).
let storagePaths = [];
if (G.file.length) {
  const { data: fvs } = await svc.from("file_version").select("storage_path").in("file_id", G.file);
  storagePaths = (fvs || []).map((x) => x.storage_path).filter(Boolean);
}

// Children-first delete plan. Each entry: [label, async fn that returns count].
const plan = [
  ["storage:files objects", async () => {
    if (!storagePaths.length) return 0;
    if (APPLY) await svc.storage.from("files").remove(storagePaths);
    return storagePaths.length;
  }],
  ["checklist_item (by task)", () => delChildIn("checklist_item", "task_id", G.task)],
  ["comment (by task)", () => delChildIn("comment", "task_id", G.task)],
  ["file_version (by file)", () => delChildIn("file_version", "file_id", G.file)],
  ["file", () => delById("file", G.file)],
  ["message (recorded)", () => delById("message", G.message)],
  ["message (by conversation)", () => delChildIn("message", "conversation_id", G.conversation)],
  ["conversation_member (by conversation)", () => delChildIn("conversation_member", "conversation_id", G.conversation)],
  ["conversation", () => delById("conversation", G.conversation)],
  ["handoff_message (by handoff)", () => delChildIn("handoff_message", "handoff_id", G.handoff)],
  ["handoff", () => delById("handoff", G.handoff)],
  ["meeting_participant (by meeting)", () => delChildIn("meeting_participant", "meeting_id", G.meeting)],
  ["meeting", () => delById("meeting", G.meeting)],
  ["activity (by task/handoff scope)", () => delChildIn("activity", "scope_id", [...G.task, ...G.handoff])],
  ["task", () => delById("task", G.task)],
  ["workstream_edge", () => delById("workstream_edge", G.workstream_edge)],
  ["project_department", () => delById("project_department", G.project_department)],
  ["project", () => delById("project", G.project)],
  ["department_member", () => delById("department_member", G.department_member)],
  ["department", () => delById("department", G.department)],
  ["notification_preference", () => delById("notification_preference", G.notification_preference)],
];

async function delById(table, ids) {
  if (!ids.length) return 0;
  if (APPLY) { const { error } = await svc.from(table).delete().in("id", ids); if (error) throw new Error(`${table}: ${error.message}`); }
  return ids.length;
}
async function delChildIn(table, col, parentIds) {
  if (!parentIds.length) return 0;
  if (!APPLY) {
    const { count } = await svc.from(table).select("id", { count: "exact", head: true }).in(col, parentIds);
    return count || 0;
  }
  const { error } = await svc.from(table).delete().in(col, parentIds);
  if (error) throw new Error(`${table}.${col}: ${error.message}`);
  return parentIds.length; // approximate (rows matched)
}

console.log(APPLY ? "\nAPPLYING cleanup:" : "\nDRY-RUN (no deletes). Re-run with --apply after approval:");
for (const [label, fn] of plan) {
  try { const n = await fn(); console.log(`  ${APPLY ? "deleted" : "would delete"} ${String(n).padStart(4)}  ${label}`); }
  catch (e) { console.log(`  ERROR  ${label}: ${e.message}`); }
}
console.log(APPLY ? "\nCleanup applied." : "\nNothing deleted (dry-run).");
