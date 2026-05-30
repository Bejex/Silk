// Small display helpers used across screens (initials, relative time, RAG, dates).

export function initials(fullName?: string | null, email?: string | null): string {
  const src = (fullName || "").trim() || (email || "").split("@")[0] || "";
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  const now = Date.now();
  const s = Math.round((now - then) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.round(d / 7);
  if (w < 5) return `${w}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function shortDate(date?: string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function isOverdue(date?: string | null): boolean {
  if (!date) return false;
  return new Date(date).getTime() < Date.now();
}

// RAG health: db value -> {key (g/a/r), label}
export const HEALTH: Record<string, { key: "g" | "a" | "r"; label: string }> = {
  on_track: { key: "g", label: "On track" },
  at_risk: { key: "a", label: "At risk" },
  off_track: { key: "r", label: "Off track" },
};

// task status -> badge class + label (matches orbit-components.css badge variants)
export const TASK_STATUS: Record<string, { cls: string; label: string }> = {
  todo: { cls: "block", label: "To do" },
  doing: { cls: "prog", label: "In progress" },
  review: { cls: "wait", label: "In review" },
  done: { cls: "done", label: "Done" },
};

// workstream status -> badge class + label
export const WS_STATUS: Record<string, { cls: string; label: string }> = {
  not_started: { cls: "ns", label: "Not started" },
  waiting: { cls: "wait", label: "Awaiting" },
  in_progress: { cls: "prog", label: "In progress" },
  done: { cls: "done", label: "Done" },
  blocked: { cls: "blk", label: "Blocked" },
};

export const HANDOFF_STATUS: Record<string, { cls: string; label: string }> = {
  pending: { cls: "wait", label: "Awaiting" },
  accepted: { cls: "prog", label: "Accepted" },
  in_progress: { cls: "prog", label: "In progress" },
  approved: { cls: "done", label: "Approved" },
  rejected: { cls: "rej", label: "Rejected" },
  changes_requested: { cls: "wait", label: "Changes requested" },
};
