// Mapping between the prototype's terse codes and the canonical DB enum values.
// The DB stores canonical values; hooks translate at the edges. Both directions provided.

export const taskStatusToDb: Record<string, "todo" | "doing" | "review" | "done"> = {
  todo: "todo",
  doing: "doing",
  prog: "doing", // prototype flow/portfolio code
  review: "review",
  done: "done",
};

export const healthToDb: Record<string, "on_track" | "at_risk" | "off_track"> = {
  g: "on_track",
  a: "at_risk",
  r: "off_track",
};
export const healthFromDb: Record<string, "g" | "a" | "r"> = {
  on_track: "g",
  at_risk: "a",
  off_track: "r",
};

export const workstreamStatusFromDb: Record<string, "ns" | "wait" | "prog" | "done" | "blocked"> = {
  not_started: "ns",
  waiting: "wait",
  in_progress: "prog",
  done: "done",
  blocked: "blocked",
};

export const handoffStatusToDb: Record<string, string> = {
  open: "pending",
  pending: "pending",
  accepted: "accepted",
  approved: "approved",
  rejected: "rejected",
  changes: "changes_requested",
  changes_requested: "changes_requested",
};

// Flow edge kind: prototype uses "gate" for approval edges.
export const edgeKindToDb: Record<string, "handoff" | "approval"> = {
  handoff: "handoff",
  gate: "approval",
  approval: "approval",
};

export const ORG_ROLE_LABEL: Record<string, string> = {
  shareholder: "Shareholder",
  admin: "Admin",
  member: "Member",
};
export const DEPT_ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  pm: "PM",
  member: "Member",
};
