// Pure view-model builder for the Project Timeline (Gantt). No React, no DOM —
// it turns the project's workstreams + tasks + hand-offs into lanes of bars on a
// month→week axis, so the screen component is just markup + a little local state.
//
// Geometry model (matches the design): the axis is divided into MONTHS, each a fixed
// FOUR week-columns wide, so the axis ticks, canvas gridlines and bar positions all
// derive from one unit and never drift. A date's position in "week-units" is its
// month index × 4 plus its fractional position within that month × 4 — date-accurate
// inside the month while keeping every month exactly 4 columns.

import { initials, shortDate, TASK_STATUS } from "@/lib/format";

export const WEEKS_PER_MONTH = 4;

/* ----------------------------- input shapes ----------------------------- */
export type TimelineProject = {
  id: string;
  name: string;
  key: string;
  start_date: string | null;
  target_date: string | null;
};

export type TimelineNode = {
  id: string; // project_department id
  lead_id: string | null;
  stage_index: number;
  is_milestone: boolean;
  milestone_label: string | null;
  milestone_date: string | null;
  department: { id: string; name: string; color: string; icon: string } | null;
};

export type TimelineTask = {
  id: string;
  key: string;
  title: string;
  status: string;
  locked: boolean;
  assignee_id: string | null;
  parent_task_id: string | null;
  project_department_id: string;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
  position: number;
};

export type TimelineHandoff = {
  id: string;
  title: string;
  status: string;
  kind: string;
  source_task_id: string | null;
  target_task_id: string | null;
};

export type TimelineProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_color: string | null;
};

/* ----------------------------- output shapes ----------------------------- */
export type Person = { initials: string; color: string; name: string };

export type Bar = {
  id: string;
  key: string;
  title: string;
  s: number; // start, in week-units from range start
  e: number; // end, in week-units
  statusClass: string; // to-do | in-prog | review | done | blocked
  badgeCls: string; // .badge variant: block|prog|wait|done
  badgeLabel: string;
  p: number; // 0..1 progress
  pctLabel: string; // "43% · 3/7"
  ck: string; // checklist ratio for the row hint ("3/7" or "")
  locked: boolean;
  done: boolean;
  overdue: boolean;
  narrow: boolean;
  isSub: boolean;
  assignee: Person | null;
  startLabel: string;
  dueLabel: string;
  durLabel: string;
  rowIndex: number; // visual row index across the whole board (header rows included)
};

export type Lane = {
  id: string;
  name: string;
  color: string;
  lead: Person | null;
  count: number;
  summary: { s: number; e: number } | null;
  tasks: Bar[];
  headerRowIndex: number;
};

export type Month = { label: string; year: string; span: number };

export type Connector = { id: string; cls: "default" | "wait" | "rej"; fromId: string; toId: string };

export type TimelineVM = {
  empty: boolean;
  range: { startMs: number; weeks: number; todayWeeks: number; months: Month[] };
  lanes: Lane[];
  connectors: Connector[];
};

/* ------------------------------- helpers -------------------------------- */
// Parse a 'YYYY-MM-DD' (or ISO) value at LOCAL midnight so a date never shifts a day
// across time zones.
function parseDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function ymIndex(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth();
}

function daysBetween(a: number, b: number): number {
  return Math.round((b - a) / 86_400_000);
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// append a value to a Map<K, V[]> bucket, creating the array on first use
function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const bucket = map.get(key);
  if (bucket) bucket.push(value);
  else map.set(key, [value]);
}

function person(id: string | null, byId: Map<string, TimelineProfile>): Person | null {
  if (!id) return null;
  const p = byId.get(id);
  if (!p) return null;
  return {
    initials: initials(p.full_name, p.email),
    color: p.avatar_color ?? "var(--slate-500)",
    name: p.full_name || p.email || "—",
  };
}

/* ------------------------------- builder -------------------------------- */
export function buildTimeline(input: {
  project: TimelineProject | null;
  nodes: TimelineNode[];
  tasks: TimelineTask[];
  checklistByTask: Record<string, { done: number; total: number }>;
  handoffs: TimelineHandoff[];
  profiles: TimelineProfile[];
  now?: Date;
}): TimelineVM {
  const { project, nodes, tasks, checklistByTask, handoffs, profiles } = input;
  const now = input.now ?? new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const profById = new Map(profiles.map((p) => [p.id, p]));

  // workstream lanes ordered by stage_index; milestone nodes (no department) excluded.
  // A task only renders if its workstream is one of these lanes — so tasks pointing at a
  // milestone/missing workstream can't appear, and must NOT inflate the range or empty check.
  const orderedNodes = nodes
    .filter((n) => !n.is_milestone && n.department)
    .sort((a, b) => a.stage_index - b.stage_index || a.id.localeCompare(b.id));
  const validPdIds = new Set(orderedNodes.map((n) => n.id));
  const renderable = tasks.filter((t) => validPdIds.has(t.project_department_id));

  const empty = renderable.length === 0;

  // ---- resolve each renderable task's start/end dates (with sensible fallbacks) ----
  const taskDates = new Map<string, { start: Date; end: Date }>();
  for (const t of renderable) {
    const start = parseDate(t.start_date) ?? parseDate(t.created_at) ?? today;
    let end = parseDate(t.due_date);
    if (!end || end.getTime() < start.getTime()) {
      // no due (or due before start) → a short, visible 5-day bar from the start
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 5);
    }
    taskDates.set(t.id, { start, end });
  }

  // ---- range: earliest..latest month across tasks + project + milestones + today ----
  const dateSamples: Date[] = [today];
  taskDates.forEach(({ start, end }) => {
    dateSamples.push(start, end);
  });
  for (const d of [parseDate(project?.start_date ?? null), parseDate(project?.target_date ?? null)]) {
    if (d) dateSamples.push(d);
  }
  for (const n of nodes) {
    const d = parseDate(n.milestone_date);
    if (d) dateSamples.push(d);
  }
  const minDate = dateSamples.reduce((m, d) => (d.getTime() < m.getTime() ? d : m), dateSamples[0]);
  const maxDate = dateSamples.reduce((m, d) => (d.getTime() > m.getTime() ? d : m), dateSamples[0]);

  // range start = first day of the earliest month; end = first day of the month AFTER the latest
  const rangeStart = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const startYm = ymIndex(rangeStart);
  const monthCount = ymIndex(maxDate) - startYm + 1;

  // map a date to its position in week-units: monthIndex*4 + fractionWithinMonth*4
  const pos = (d: Date): number => {
    const mi = ymIndex(d) - startYm;
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const frac = (d.getTime() - first) / (next - first);
    return mi * WEEKS_PER_MONTH + frac * WEEKS_PER_MONTH;
  };

  const weeks = monthCount * WEEKS_PER_MONTH;
  const todayWeeks = pos(today);

  const months: Month[] = [];
  for (let i = 0; i < monthCount; i++) {
    const mIdx = (startYm + i) % 12;
    const yr = Math.floor((startYm + i) / 12);
    months.push({
      label: MONTH_NAMES[mIdx],
      year: i === 0 || mIdx === 0 ? String(yr) : "",
      span: WEEKS_PER_MONTH,
    });
  }

  // ---- bars: build per task, grouped by workstream, sub-tasks nested ----
  const tasksByPd = new Map<string, TimelineTask[]>();
  for (const t of renderable) pushTo(tasksByPd, t.project_department_id, t);

  let rowIndex = 0; // running visual row index across the whole board
  const lanes: Lane[] = [];
  const barById = new Map<string, Bar>();

  function makeBar(t: TimelineTask, isSub: boolean): Bar {
    const { start, end } = taskDates.get(t.id)!;
    const s = pos(start);
    let e = pos(end);
    if (e - s < 0.45) e = s + 0.45; // keep a sliver visible

    const locked = !!t.locked;
    const statusClass = locked
      ? "blocked"
      : t.status === "doing"
        ? "in-prog"
        : t.status === "review"
          ? "review"
          : t.status === "done"
            ? "done"
            : "to-do";
    const meta = TASK_STATUS[t.status] ?? { cls: "block", label: t.status };

    const cl = checklistByTask[t.id];
    let p: number;
    if (cl && cl.total > 0) p = cl.done / cl.total;
    else p = t.status === "done" ? 1 : t.status === "review" ? 0.66 : t.status === "doing" ? 0.4 : 0;
    const pctLabel =
      cl && cl.total > 0 ? `${Math.round(p * 100)}% · ${cl.done}/${cl.total}` : `${Math.round(p * 100)}%`;

    const dueDate = parseDate(t.due_date);
    const overdue = !!dueDate && !locked && t.status !== "done" && dueDate.getTime() < today.getTime();

    const bar: Bar = {
      id: t.id,
      key: t.key,
      title: t.title,
      s,
      e,
      statusClass,
      badgeCls: meta.cls,
      badgeLabel: meta.label,
      p,
      pctLabel,
      ck: cl && cl.total > 0 ? `${cl.done}/${cl.total}` : "",
      locked,
      done: t.status === "done",
      overdue,
      narrow: e - s < 1.6,
      isSub,
      assignee: person(t.assignee_id, profById),
      startLabel: shortDate(start.toISOString()),
      // only present a real due date; the +5d fallback end is geometry-only, so don't
      // dress it up as a due date (and overdue stays tied to the explicit due_date above)
      dueLabel: t.due_date ? shortDate(t.due_date) : "—",
      durLabel: t.due_date ? `${Math.max(1, daysBetween(start.getTime(), end.getTime()))}d` : "",
      rowIndex: 0, // set during layout below
    };
    return bar;
  }

  for (const node of orderedNodes) {
    const laneTasks = (tasksByPd.get(node.id) ?? []).slice();
    // parents (by position), each immediately followed by its sub-tasks (by position)
    const parents = laneTasks.filter((t) => !t.parent_task_id).sort((a, b) => a.position - b.position);
    const subsByParent = new Map<string, TimelineTask[]>();
    for (const t of laneTasks) {
      if (t.parent_task_id) pushTo(subsByParent, t.parent_task_id, t);
    }

    const headerRowIndex = rowIndex++;
    const bars: Bar[] = [];
    for (const parent of parents) {
      const pb = makeBar(parent, false);
      pb.rowIndex = rowIndex++;
      bars.push(pb);
      barById.set(pb.id, pb);
      const subs = (subsByParent.get(parent.id) ?? []).sort((a, b) => a.position - b.position);
      for (const sub of subs) {
        const sb = makeBar(sub, true);
        sb.rowIndex = rowIndex++;
        bars.push(sb);
        barById.set(sb.id, sb);
      }
    }
    // orphan sub-tasks (parent not in this lane) — render flat so they're never lost
    for (const t of laneTasks) {
      if (t.parent_task_id && !parents.some((p) => p.id === t.parent_task_id) && !barById.has(t.id)) {
        const b = makeBar(t, false);
        b.rowIndex = rowIndex++;
        bars.push(b);
        barById.set(b.id, b);
      }
    }

    const summary =
      bars.length > 0
        ? { s: Math.min(...bars.map((b) => b.s)), e: Math.max(...bars.map((b) => b.e)) }
        : null;

    lanes.push({
      id: node.id,
      name: node.department!.name,
      color: node.department!.color,
      lead: person(node.lead_id, profById),
      count: bars.length,
      summary,
      tasks: bars,
      headerRowIndex,
    });
  }

  // ---- connectors: hand-offs that link a source task to a target task ----
  const connectors: Connector[] = [];
  for (const h of handoffs) {
    if (!h.source_task_id || !h.target_task_id) continue;
    if (!barById.has(h.source_task_id) || !barById.has(h.target_task_id)) continue;
    const cls: Connector["cls"] =
      h.status === "rejected"
        ? "rej"
        : h.status === "pending" || h.status === "changes_requested"
          ? "wait"
          : "default";
    connectors.push({ id: h.id, cls, fromId: h.source_task_id, toId: h.target_task_id });
  }

  return { empty, range: { startMs: rangeStart.getTime(), weeks, todayWeeks, months }, lanes, connectors };
}
