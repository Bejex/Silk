// Hierarchical TanStack Query keys for targeted invalidation. Hooks import these;
// they are never edited by per-screen work.
export const qk = {
  org: ["org"] as const,
  profiles: ["profiles"] as const,
  departments: ["departments"] as const,
  department: (id: string) => ["department", id] as const,
  projects: ["projects"] as const,
  project: (key: string) => ["project", key] as const,
  workstreamTasks: (pdId: string) => ["workstream", pdId, "tasks"] as const,
  task: (key: string) => ["task", key] as const,
  handoffs: (box: "in" | "out") => ["handoffs", box] as const,
  deptTasks: (deptId: string) => ["dept", deptId, "tasks"] as const,
};
