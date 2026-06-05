// UI-audit discovery: resolve concrete dynamic-route params from the DB (service role = ground truth).
// Run: node e2e/audit/discover.mjs
import { service } from "../lib/db.mjs";
import { ORG_ID } from "../lib/env.mjs";

const svc = service();

const out = {};

const { data: projects, error: pe } = await svc
  .from("project")
  .select("id,key,name,status")
  .eq("org_id", ORG_ID)
  .order("created_at", { ascending: true });
if (pe) { console.error("project query error:", pe.message); process.exit(1); }
out.projects = projects;

// project_department (workstreams) with dept name — these are the board [dept] params.
const { data: pds, error: pde } = await svc
  .from("project_department")
  .select("id,project_id,department_id");
if (pde) console.error("project_department error:", pde.message);
out.project_departments = pds;

const { data: tasks, error: te } = await svc
  .from("task")
  .select("key,title,project_id,project_department_id,status")
  .limit(20);
if (te) console.error("task error:", te.message);
out.sample_tasks = tasks;

const { data: convos, error: ce } = await svc
  .from("conversation")
  .select("id,kind,title,created_by")
  .limit(20);
if (ce) console.error("conversation error:", ce.message);
out.conversations = convos;

const { data: handoffs, error: he } = await svc
  .from("handoff")
  .select("id,kind,status,title,from_department_id,to_department_id")
  .limit(10);
if (he) console.error("handoff error:", he.message);
out.handoffs = handoffs;

console.log(JSON.stringify(out, null, 2));
