"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useDeptTasks, useDepartments, useMe } from "@/hooks/queries";
import { useReassignTask, useSetTaskStatus } from "@/hooks/mutations";
import { AssigneeTrigger } from "@/components/AssigneePicker";
import { initials } from "@/lib/format";
import "@/styles/screens/depttasks.css";
import "@/styles/screens/assignee.css";

/* =========================================================================
 * Department Tasks — a dense, department-wide task table spanning every
 * workstream across every project. Ported from the Orbit prototype
 * "Orbit Department tasks.html" + orbit-depttasks.js.
 *
 * Real data replaces the prototype's mock arrays: useDeptTasks(deptId) returns
 * every task in the department's workstreams (each enriched with project,
 * department, assignee). Filtering / sorting / pagination is client-side over
 * that set, mirroring the prototype JS. Inline status change → useSetTaskStatus;
 * inline reassign → the shared AssigneeTrigger (→ useReassignTask).
 *
 * Gated to the department Owner / PM and org Admins (the write affordances; RLS
 * enforces the same on the server). Others see a permission .empty.
 * ======================================================================= */

type StatusId = "todo" | "doing" | "review" | "done";

// status → badge class + dot class + label (DB enum values).
const STATUSES: { id: StatusId; nm: string; cls: string }[] = [
  { id: "todo", nm: "To Do", cls: "todo" },
  { id: "doing", nm: "In Progress", cls: "prog" },
  { id: "review", nm: "In Review", cls: "review" },
  { id: "done", nm: "Done", cls: "done" },
];
const ST_BY = Object.fromEntries(STATUSES.map((s) => [s.id, s])) as Record<StatusId, (typeof STATUSES)[number]>;

const PRIS = ["urgent", "high", "med", "low"] as const;
const PRI_LABEL: Record<string, string> = { urgent: "Urgent", high: "High", med: "Medium", low: "Low" };
const PRI_RANK: Record<string, number> = { urgent: 4, high: 3, med: 2, low: 1 };

type DueId = "overdue" | "today" | "week" | "none";
const DUE_OPTS: { id: DueId; nm: string }[] = [
  { id: "overdue", nm: "Overdue" },
  { id: "today", nm: "Due today" },
  { id: "week", nm: "Next 7 days" },
  { id: "none", nm: "No due date" },
];
const DUE_LABEL: Record<string, string> = { overdue: "Overdue", today: "Due today", week: "Next 7 days", none: "No due date" };

type SortField = "due" | "priority" | "key" | "title" | "project";
const SORT_OPTS: { id: SortField; nm: string }[] = [
  { id: "due", nm: "Due date" },
  { id: "priority", nm: "Priority" },
  { id: "key", nm: "Key" },
  { id: "title", nm: "Title" },
  { id: "project", nm: "Project" },
];

const PAGE_SIZE = 12;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Task view-model shape produced by useDeptTasks.
type Task = {
  id: string;
  key: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  locked: boolean;
  assignee_id: string | null;
  project: { id: string; key: string; name: string } | null;
  department: { id: string; name: string; color: string } | null;
  assignee: { id: string; full_name: string | null; email: string; avatar_color: string } | null;
};

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// Due classification, mirroring the prototype's dueBucket/dueInfo over a real date.
function dueBucket(t: Task): DueId | "later" {
  if (!t.due_date) return "none";
  const today = startOfToday();
  const due = new Date(t.due_date);
  due.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (t.status !== "done" && days < 0) return "overdue";
  if (days === 0) return "today";
  if (days >= 1 && days <= 7) return "week";
  return "later";
}
function isOverdueTask(t: Task): boolean {
  return dueBucket(t) === "overdue" && t.status !== "done";
}
function dueInfo(t: Task): { label: string; cls: string } {
  if (!t.due_date) return { label: "—", cls: "none" };
  const today = startOfToday();
  const due = new Date(t.due_date);
  due.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  const date = `${MONTHS[due.getMonth()]} ${due.getDate()}`;
  if (t.status === "done") return { label: date, cls: "" };
  if (days < 0) return { label: date, cls: "late" };
  if (days === 0) return { label: "Today", cls: "soon" };
  if (days === 1) return { label: "Tomorrow", cls: "soon" };
  return { label: date, cls: "" };
}

type Filters = { proj: string | null; status: StatusId | null; who: string | null; pri: string | null; due: DueId | null; q: string };

export default function DeptTasksPage({ params }: { params: { id: string } }) {
  const deptId = params.id;

  const { data: departments } = useDepartments();
  const { data: me } = useMe();
  const { data, isLoading } = useDeptTasks(deptId);
  const reassign = useReassignTask();
  const setStatus = useSetTaskStatus();

  const dept = useMemo(() => (departments ?? []).find((d) => d.id === deptId) ?? null, [departments, deptId]);

  // Write/view gate: org Admin, or Owner / PM of this department.
  const canManage =
    me?.profile.org_role === "admin" ||
    (me?.memberships ?? []).some((m) => m.department_id === deptId && (m.dept_role === "owner" || m.dept_role === "pm"));

  const tasks = (data?.tasks ?? []) as unknown as Task[];

  // ---------------- toolbar / table state ----------------
  const [filters, setFilters] = useState<Filters>({ proj: null, status: null, who: null, pri: null, due: null, q: "" });
  const [sort, setSort] = useState<{ field: SortField; dir: "asc" | "desc" }>({ field: "due", dir: "asc" });
  const [page, setPage] = useState(1);
  const [openDrop, setOpenDrop] = useState<string | null>(null); // toolbar fdrop id
  const [openStatus, setOpenStatus] = useState<string | null>(null); // row id with status menu open
  const [openQa, setOpenQa] = useState<string | null>(null); // row id with quick-actions open
  const searchRef = useRef<HTMLInputElement>(null);
  const [statusUp, setStatusUp] = useState(false);
  const [qaUp, setQaUp] = useState(false);

  // distinct projects / assignees present in the data, for the filter menus.
  const projects = useMemo(() => {
    const m = new Map<string, { id: string; key: string; name: string }>();
    tasks.forEach((t) => t.project && !m.has(t.project.id) && m.set(t.project.id, t.project));
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [tasks]);
  const projColor = (id: string) => {
    const i = projects.findIndex((p) => p.id === id);
    const palette = ["var(--rag-amber)", "var(--rag-green)", "var(--rag-red)", "var(--blue-500)", "var(--indigo-500)"];
    return palette[i % palette.length];
  };
  const teamMembers = useMemo(() => (dept?.members ?? []).filter((m) => m.profile).map((m) => m.profile!), [dept]);

  // ---------------- matching (mirrors prototype) ----------------
  const matchProj = (t: Task) => !filters.proj || t.project?.id === filters.proj;
  const matchStatus = (t: Task) => !filters.status || t.status === filters.status;
  const matchWho = (t: Task) => !filters.who || (filters.who === "__none__" ? !t.assignee_id : t.assignee_id === filters.who);
  const matchPri = (t: Task) => !filters.pri || t.priority === filters.pri;
  const matchDue = (t: Task) => {
    if (!filters.due) return true;
    if (filters.due === "overdue") return isOverdueTask(t);
    if (filters.due === "today") return dueBucket(t) === "today";
    if (filters.due === "week") return dueBucket(t) === "today" || dueBucket(t) === "week";
    if (filters.due === "none") return !t.due_date;
    return true;
  };
  const matchQ = (t: Task) => !filters.q || `${t.title} ${t.key}`.toLowerCase().includes(filters.q.toLowerCase());
  // base set = everything except the status filter (drives the stat strip)
  const matchesExceptStatus = (t: Task) => matchProj(t) && matchWho(t) && matchPri(t) && matchDue(t) && matchQ(t);
  const matchesAll = (t: Task) => matchesExceptStatus(t) && matchStatus(t);

  // ---------------- sort ----------------
  const dueSortVal = (t: Task) => {
    if (t.status === "done") return 1e15;
    if (!t.due_date) return 1e14;
    return new Date(t.due_date).getTime();
  };
  const compare = (a: Task, b: Task) => {
    const dir = sort.dir === "asc" ? 1 : -1;
    let r = 0;
    switch (sort.field) {
      case "key": r = a.key.localeCompare(b.key); break;
      case "title": r = a.title.localeCompare(b.title); break;
      case "project": r = (a.project?.name ?? "").localeCompare(b.project?.name ?? ""); break;
      case "priority": r = (PRI_RANK[b.priority] ?? 0) - (PRI_RANK[a.priority] ?? 0); break; // asc shows urgent→low
      case "due": r = dueSortVal(a) - dueSortVal(b); break;
    }
    if (r === 0) r = a.key.localeCompare(b.key);
    return r * dir;
  };

  // ---------------- derived rows / stats / pagination ----------------
  const statBase = useMemo(() => tasks.filter(matchesExceptStatus), [tasks, filters]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => tasks.filter(matchesAll).sort(compare), [tasks, filters, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const curPage = Math.min(page, pages);
  const start = (curPage - 1) * PAGE_SIZE;
  const slice = filtered.slice(start, start + PAGE_SIZE);

  const counts = useMemo(() => {
    const byStatus: Record<string, number> = { todo: 0, doing: 0, review: 0, done: 0 };
    let overdue = 0;
    let unassigned = 0;
    statBase.forEach((t) => {
      byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
      if (isOverdueTask(t)) overdue += 1;
      if (!t.assignee_id) unassigned += 1;
    });
    return { byStatus, overdue, unassigned };
  }, [statBase]);

  const anyFilter = !!(filters.proj || filters.status || filters.who || filters.pri || filters.due || filters.q);

  function clearFilters() {
    setFilters({ proj: null, status: null, who: null, pri: null, due: null, q: "" });
    setPage(1);
    if (searchRef.current) searchRef.current.value = "";
  }
  function patch(p: Partial<Filters>) {
    setFilters((f) => ({ ...f, ...p }));
    setPage(1);
    setOpenDrop(null);
  }
  function toggleSort(field: SortField) {
    setSort((s) => (s.field === field ? { field, dir: s.dir === "asc" ? "desc" : "asc" } : { field, dir: "asc" }));
  }

  // outside-click + Escape close every open menu.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const el = e.target as HTMLElement;
      if (!el.closest(".fdrop") && !el.closest(".c-status") && !el.closest(".c-more")) {
        setOpenDrop(null);
        setOpenStatus(null);
        setOpenQa(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenDrop(null);
        setOpenStatus(null);
        setOpenQa(null);
      }
      if (e.key === "/" && !/input|textarea/i.test((document.activeElement?.tagName ?? "").toLowerCase())) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // smart up/down placement for the small row menus.
  function placeStatus(id: string, cell: HTMLElement | null) {
    setOpenStatus(id);
    if (cell) {
      const r = cell.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      setStatusUp(below < 240 && r.top > below);
    }
  }
  function placeQa(id: string, cell: HTMLElement | null) {
    setOpenQa(id);
    if (cell) {
      const r = cell.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      setQaUp(below < 220 && r.top > below);
    }
  }

  const avatarText = me?.profile ? initials(me.profile.full_name, me.profile.email) : "?";
  const avatarColor = me?.profile?.avatar_color ?? "var(--blue-600)";
  const deptColor = dept?.color ?? "var(--blue-500)";

  // ---------------- topbar (shared across states) ----------------
  const topbar = (
    <header className="topbar">
      <div className="title">Tasks</div>
      <span
        className="badge"
        style={{ color: "var(--fg-muted)", background: "var(--surface-sunken)", borderColor: "var(--border)" }}
      >
        {dept?.name ?? "Department"} · all workstreams
      </span>
      <div className="spacer"></div>
      <span className="avatar sm" style={{ background: avatarColor }}>
        {avatarText}
      </span>
    </header>
  );

  // ---------------- permission gate ----------------
  // Wait for `me` to load before denying — canManage derives from it, so an
  // unguarded check flashes the lock state for legit Owners/PMs/Admins.
  if (me && !canManage) {
    return (
      <>
        {topbar}
        <div className="page">
          <div className="page-inner">
            <div className="scr-dt">
              <div className="dt-empty-wrap">
                <div className="empty">
                  <div className="art">
                    <Icon name="lock" />
                  </div>
                  <div className="et">You don&apos;t have access</div>
                  <div className="es">
                    Only the department&apos;s Owner or PM (or an org Admin) can view the cross-workstream task table.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // ---------------- toolbar ----------------
  const toolbar = (
    <div className={`dt-bar${anyFilter ? " has-filters" : ""}`}>
      <label className="dt-search">
        <Icon name="search" />
        <input
          ref={searchRef}
          type="text"
          placeholder="Search tasks — title or key"
          aria-label="Search tasks"
          onChange={(e) => patch({ q: e.target.value })}
        />
        <span className="k">/</span>
      </label>
      <span className="spacer"></span>
      <div className="filters">
        {/* Project */}
        <div className={`fdrop${openDrop === "proj" ? " open" : ""}`}>
          <button className={`fbtn${filters.proj ? " set" : ""}`} onClick={() => setOpenDrop(openDrop === "proj" ? null : "proj")}>
            <Icon name="folder-kanban" />
            <span>{filters.proj ? projects.find((p) => p.id === filters.proj)?.name ?? "Project" : "Project"}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="fmenu">
            <div className={`fopt${!filters.proj ? " sel" : ""}`} onClick={() => patch({ proj: null })}>
              All projects
              <Icon name="check" className="check" />
            </div>
            {projects.map((p) => (
              <div key={p.id} className={`fopt${filters.proj === p.id ? " sel" : ""}`} onClick={() => patch({ proj: p.id })}>
                <span className="d" style={{ background: projColor(p.id) }} />
                {p.name}
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>

        {/* Status */}
        <div className={`fdrop${openDrop === "status" ? " open" : ""}`}>
          <button className={`fbtn${filters.status ? " set" : ""}`} onClick={() => setOpenDrop(openDrop === "status" ? null : "status")}>
            <Icon name="circle-dot" />
            <span>{filters.status ? ST_BY[filters.status].nm : "Status"}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="fmenu">
            <div className={`fopt${!filters.status ? " sel" : ""}`} onClick={() => patch({ status: null })}>
              All statuses
              <Icon name="check" className="check" />
            </div>
            {STATUSES.map((s) => (
              <div key={s.id} className={`fopt${filters.status === s.id ? " sel" : ""}`} onClick={() => patch({ status: s.id })}>
                <span className={`d ${s.cls}`} />
                {s.nm}
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>

        {/* Assignee */}
        <div className={`fdrop${openDrop === "who" ? " open" : ""}`}>
          <button className={`fbtn${filters.who ? " set" : ""}`} onClick={() => setOpenDrop(openDrop === "who" ? null : "who")}>
            <Icon name="user" />
            <span>
              {filters.who
                ? filters.who === "__none__"
                  ? "Unassigned"
                  : teamMembers.find((p) => p.id === filters.who)?.full_name ?? "Assignee"
                : "Assignee"}
            </span>
            <Icon name="chevron-down" />
          </button>
          <div className="fmenu">
            <div className={`fopt${!filters.who ? " sel" : ""}`} onClick={() => patch({ who: null })}>
              All assignees
              <Icon name="check" className="check" />
            </div>
            <div className={`fopt${filters.who === "__none__" ? " sel" : ""}`} onClick={() => patch({ who: "__none__" })}>
              <span className="d" style={{ background: "transparent", boxShadow: "inset 0 0 0 1.5px var(--border-strong)" }} />
              Unassigned
              <Icon name="check" className="check" />
            </div>
            {teamMembers.map((p) => (
              <div key={p.id} className={`fopt${filters.who === p.id ? " sel" : ""}`} onClick={() => patch({ who: p.id })}>
                <span className="avatar sm" style={{ background: p.avatar_color }}>
                  {initials(p.full_name, p.email)}
                </span>
                <span>{p.full_name || p.email}</span>
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>

        {/* Priority */}
        <div className={`fdrop${openDrop === "pri" ? " open" : ""}`}>
          <button className={`fbtn${filters.pri ? " set" : ""}`} onClick={() => setOpenDrop(openDrop === "pri" ? null : "pri")}>
            <Icon name="signal" />
            <span>{filters.pri ? PRI_LABEL[filters.pri] : "Priority"}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="fmenu">
            <div className={`fopt${!filters.pri ? " sel" : ""}`} onClick={() => patch({ pri: null })}>
              All priorities
              <Icon name="check" className="check" />
            </div>
            {PRIS.map((p) => (
              <div key={p} className={`fopt${filters.pri === p ? " sel" : ""}`} onClick={() => patch({ pri: p })}>
                <span className={`pri ${p}`} />
                {PRI_LABEL[p]}
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>

        {/* Due */}
        <div className={`fdrop${openDrop === "due" ? " open" : ""}`}>
          <button className={`fbtn${filters.due ? " set" : ""}`} onClick={() => setOpenDrop(openDrop === "due" ? null : "due")}>
            <Icon name="calendar-clock" />
            <span>{filters.due ? DUE_LABEL[filters.due] : "Due"}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="fmenu">
            <div className={`fopt${!filters.due ? " sel" : ""}`} onClick={() => patch({ due: null })}>
              Any due date
              <Icon name="check" className="check" />
            </div>
            {DUE_OPTS.map((d) => (
              <div key={d.id} className={`fopt${filters.due === d.id ? " sel" : ""}`} onClick={() => patch({ due: d.id })}>
                {d.nm}
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <span className="bar-div"></span>

      {/* Sort */}
      <div className={`fdrop${openDrop === "sort" ? " open" : ""}`}>
        <button className="fbtn" onClick={() => setOpenDrop(openDrop === "sort" ? null : "sort")}>
          <Icon name="arrow-up-down" />
          <span>Sort</span>
          <span className="arrow">
            <Icon name="chevron-down" />
          </span>
        </button>
        <div className="fmenu right">
          {SORT_OPTS.map((f) => {
            const on = sort.field === f.id;
            return (
              <div
                key={f.id}
                className={`fopt${on ? " sel" : ""}`}
                onClick={() => {
                  toggleSort(f.id);
                  setOpenDrop(null);
                }}
              >
                {f.nm}
                {on ? (
                  <span className="ord">
                    <Icon name={sort.dir === "asc" ? "arrow-up" : "arrow-down"} />
                  </span>
                ) : (
                  <Icon name="check" className="check" style={{ opacity: 0 }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <button className="dt-clear" onClick={clearFilters}>
        <Icon name="x" />
        Clear
      </button>
    </div>
  );

  // ---------------- header sort cell ----------------
  const HeadSort = ({ field, label, extra = "" }: { field: SortField; label: string; extra?: string }) => {
    const on = sort.field === field;
    return (
      <span className={`h sortable${on ? " sorted" : ""}${extra ? ` ${extra}` : ""}`} onClick={() => toggleSort(field)}>
        {label}
        <span className="si">
          <Icon name={on && sort.dir === "desc" ? "arrow-down" : "arrow-up"} />
        </span>
      </span>
    );
  };

  return (
    <>
      {topbar}
      <div className="page">
        <div className="page-inner">
          <div className="scr-dt">
            {toolbar}

            {isLoading ? (
              /* ===== LOADING SKELETON ===== */
              <div className="dt-skel" style={{ display: "block" }} aria-hidden="true">
                <div className="sk-strip">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div className="sk-stat" key={i}>
                      <div className="sk a"></div>
                      <div className="sk b"></div>
                    </div>
                  ))}
                </div>
                <div className="sk-table">
                  {["70%", "62%", "80%", "55%", "74%", "66%", "58%", "72%"].map((w, i) => (
                    <div className="sk-row" key={i}>
                      <div className="sk" style={{ width: 54 }}></div>
                      <div className="sk t" style={{ width: w }}></div>
                      <div className="sk" style={{ width: 88 }}></div>
                      <div className="sk chip" style={{ width: 84 }}></div>
                      <div className="sk pill" style={{ width: 104 }}></div>
                      <div className="sk" style={{ width: 64 }}></div>
                      <div className="sk" style={{ width: 120 }}></div>
                      <div className="sk r"></div>
                      <div className="sk c"></div>
                      <div className="sk c"></div>
                    </div>
                  ))}
                </div>
              </div>
            ) : total === 0 ? (
              /* ===== EMPTY STATE ===== */
              <div className="dt-empty-wrap">
                <div className="empty">
                  <div className="art">
                    <Icon name="list-checks" />
                  </div>
                  <div className="et">No tasks</div>
                  <div className="es">
                    {anyFilter
                      ? "No tasks match the current filters across the department's workstreams. Clear a filter, or create the first task for a project."
                      : "No tasks across this department's workstreams yet."}
                  </div>
                  {anyFilter && (
                    <button className="btn btn-secondary ea" onClick={clearFilters}>
                      <Icon name="rotate-ccw" />
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* ===== FILLED ===== */
              <div className="dt-live">
                {/* summary stat strip */}
                <div className="dt-stats">
                  {STATUSES.map((s) => (
                    <div
                      key={s.id}
                      className={`stat${filters.status === s.id ? " active" : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => patch({ status: filters.status === s.id ? null : s.id })}
                    >
                      <div className="k">
                        <span className={`d ${s.cls}`} />
                        {s.nm}
                      </div>
                      <div className="v">{counts.byStatus[s.id] ?? 0}</div>
                    </div>
                  ))}
                  <div
                    className={`stat crit${filters.due === "overdue" ? " active" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => patch({ due: filters.due === "overdue" ? null : "overdue" })}
                  >
                    <div className="k">
                      <Icon name="alert-triangle" />
                      Overdue
                    </div>
                    <div className="v">{counts.overdue}</div>
                  </div>
                  <div
                    className={`stat warn${filters.who === "__none__" ? " active" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => patch({ who: filters.who === "__none__" ? null : "__none__" })}
                  >
                    <div className="k">
                      <Icon name="user-x" />
                      Unassigned
                    </div>
                    <div className="v">{counts.unassigned}</div>
                  </div>
                </div>

                {/* table */}
                <div className="dt-table">
                  <div className="dt-head">
                    <HeadSort field="key" label="Key" />
                    <HeadSort field="title" label="Title" />
                    <HeadSort field="project" label="Project" />
                    <span className="h">Workstream</span>
                    <span className="h">Status</span>
                    <HeadSort field="priority" label="Priority" />
                    <span className="h">Assignee</span>
                    <HeadSort field="due" label="Due" extra="r" />
                    <span className="h c">Lock</span>
                    <span className="h c"></span>
                  </div>
                  <div className="dt-body">
                    {slice.map((t) => {
                      const di = dueInfo(t);
                      const st = ST_BY[(t.status as StatusId)] ?? ST_BY.todo;
                      const ws = t.department;
                      return (
                        <div className={`dt-row${t.locked ? " locked" : ""}`} key={t.id} data-key={t.key}>
                          <span className="c-key">{t.key}</span>
                          <Link className="c-title" href={`/tasks/${t.key}`}>
                            {t.title}
                          </Link>
                          <span className="c-proj">
                            <span className="pdot" style={{ background: projColor(t.project?.id ?? "") }} />
                            {t.project?.name ?? "—"}
                          </span>
                          <span className="c-ws">
                            {ws ? (
                              <span className="dept">
                                <span className="sw" style={{ background: ws.color }} />
                                <span className="nm">{ws.name}</span>
                              </span>
                            ) : (
                              <span className="c-lock">
                                <span className="dash">·</span>
                              </span>
                            )}
                          </span>

                          {/* status — static badge when locked, else inline dd */}
                          {t.locked ? (
                            <div className="stdd-static">
                              <span className="badge block">
                                <Icon name="lock" />
                                Blocked
                              </span>
                            </div>
                          ) : (
                            <div
                              className={`c-status${openStatus === t.id ? " open" : ""}${openStatus === t.id && statusUp ? " up" : ""}`}
                            >
                              <button
                                className="st-trig"
                                aria-haspopup="menu"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (openStatus === t.id) setOpenStatus(null);
                                  else {
                                    setOpenQa(null);
                                    placeStatus(t.id, e.currentTarget.closest(".c-status") as HTMLDivElement);
                                  }
                                }}
                              >
                                <span className={`badge ${st.cls}`}>
                                  <span className="d" />
                                  {st.nm}
                                </span>
                                <Icon name="chevron-down" className="chev" />
                              </button>
                              {openStatus === t.id && (
                                <div className="st-menu" role="menu">
                                  <div className="mh">Set status</div>
                                  {STATUSES.map((s) => (
                                    <div
                                      key={s.id}
                                      className={`st-opt${s.id === t.status ? " cur" : ""}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (s.id !== t.status) setStatus.mutate({ taskId: t.id, status: s.id });
                                        setOpenStatus(null);
                                      }}
                                    >
                                      <span className={`d ${s.cls}`} />
                                      <span className="nm">{s.nm}</span>
                                      <Icon name="check" className="check" />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          <span className="c-pri">
                            <span className="pri-label">
                              <span className={`pri ${t.priority}`} />
                              {PRI_LABEL[t.priority] ?? t.priority}
                            </span>
                          </span>

                          <span className="c-asn">
                            <AssigneeTrigger
                              currentAssigneeId={t.assignee_id}
                              departmentId={deptId}
                              labelled
                              onPick={(id) => reassign.mutate({ taskId: t.id, assigneeId: id })}
                            />
                          </span>

                          <span className={`c-due ${di.cls}`}>{di.label}</span>

                          <span className="c-lock">
                            {t.locked ? (
                              <span className="dt-lock">
                                <Icon name="lock" />
                                <span className="tip">Locked — waiting on a gate</span>
                              </span>
                            ) : (
                              <span className="dash">·</span>
                            )}
                          </span>

                          <span className={`c-more${openQa === t.id ? " open" : ""}${openQa === t.id && qaUp ? " up" : ""}`}>
                            <button
                              className="qa-trig"
                              aria-haspopup="menu"
                              aria-label="Row actions"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (openQa === t.id) setOpenQa(null);
                                else {
                                  setOpenStatus(null);
                                  placeQa(t.id, e.currentTarget.closest(".c-more") as HTMLDivElement);
                                }
                              }}
                            >
                              <Icon name="more-horizontal" />
                            </button>
                            {openQa === t.id && (
                              <div className="qa-menu" role="menu">
                                <Link className="qa-opt" href={`/tasks/${t.key}`} onClick={() => setOpenQa(null)}>
                                  <Icon name="square-arrow-out-up-right" />
                                  Open
                                </Link>
                                {!t.locked && (
                                  <div
                                    className="qa-opt"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const cell = (e.currentTarget.closest(".dt-row")?.querySelector(".c-status") ?? null) as HTMLElement | null;
                                      setOpenQa(null);
                                      placeStatus(t.id, cell);
                                    }}
                                  >
                                    <Icon name="circle-dot" />
                                    Change status
                                  </div>
                                )}
                                <div className="qa-sep"></div>
                                <div
                                  className="qa-opt"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard?.writeText(t.key);
                                    setOpenQa(null);
                                  }}
                                >
                                  <Icon name="copy" />
                                  Copy key
                                </div>
                              </div>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* footer / pagination */}
                <div className="dt-foot">
                  <span className="count">
                    Showing{" "}
                    <b>
                      {start + 1}–{start + slice.length}
                    </b>{" "}
                    of <b>{total}</b> tasks
                  </span>
                  <span className="spacer"></span>
                  <div className="dt-pager">
                    <button className="pg-btn" disabled={curPage <= 1} aria-label="Previous page" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                      <Icon name="chevron-left" />
                    </button>
                    {pageNumbers(curPage, pages).map((n, i) =>
                      n === "gap" ? (
                        <span className="pg-gap" key={`g${i}`}>
                          …
                        </span>
                      ) : (
                        <button key={n} className={`pg-btn${n === curPage ? " cur" : ""}`} onClick={() => setPage(n)}>
                          {n}
                        </button>
                      ),
                    )}
                    <button className="pg-btn" disabled={curPage >= pages} aria-label="Next page" onClick={() => setPage((p) => Math.min(pages, p + 1))}>
                      <Icon name="chevron-right" />
                    </button>
                  </div>
                  <span className="dt-pgsize">{PAGE_SIZE} per page</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// numbered pages: 1 … (p-1) p (p+1) … last (mirrors the prototype's renderFooter).
function pageNumbers(page: number, pages: number): (number | "gap")[] {
  const nums: (number | "gap")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || (i >= page - 1 && i <= page + 1)) nums.push(i);
    else if (nums[nums.length - 1] !== "gap") nums.push("gap");
  }
  return nums;
}
