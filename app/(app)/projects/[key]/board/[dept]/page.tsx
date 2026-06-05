"use client";

import "@/styles/screens/board.css";
import "@/styles/screens/assignee.css";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Icon } from "@/components/Icon";
import { AssigneeTrigger } from "@/components/AssigneePicker";
import { openHandoffComposer } from "@/components/HandoffComposer";
import { useMe, useOrg, useProfiles, useProject, useWorkstreamTasks } from "@/hooks/queries";
import { useQuickAddTask, useReassignTask, useSetTaskStatus } from "@/hooks/mutations";
import { initials, TASK_STATUS, HEALTH } from "@/lib/format";
import type { Tables } from "@/lib/database.types";

type Task = Tables<"task">;
type Profile = Pick<Tables<"profile">, "id" | "full_name" | "email" | "avatar_color" | "org_role">;
type Status = Task["status"];

/* Column order + dot colors mirror the prototype's COLUMNS (labels come from format.TASK_STATUS). */
const COLUMNS: { id: Status; dot: string }[] = [
  { id: "todo", dot: "var(--slate-400)" },
  { id: "doing", dot: "var(--st-prog-dot)" },
  { id: "review", dot: "var(--st-wait-dot)" },
  { id: "done", dot: "var(--st-done-dot)" },
];

/* Label color map from the prototype; unknown labels fall back to a neutral dot. */
const LABEL_COLORS: Record<string, string> = {
  identity: "var(--indigo-500)",
  network: "var(--blue-500)",
  security: "var(--red-500)",
  observability: "var(--amber-500)",
  infra: "var(--slate-500)",
  procurement: "var(--amber-600)",
};
const labelColor = (l: string) => LABEL_COLORS[l] ?? "var(--slate-500)";

const PRIS: Task["priority"][] = ["low", "med", "high", "urgent"];
const PRI_LABEL: Record<string, string> = { low: "Low", med: "Medium", high: "High", urgent: "Urgent" };

// Writes go to the (cloud) backend over the network. When the device is offline a
// write would fail silently after the UI already moved the card — so we short-circuit
// with a clear message instead. See the project guide's resilience plan.
const OFFLINE_MSG = "You’re offline — changes won’t be saved.";
const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

/* ---------- task card ---------- */
// Handlers take the task's own id/key so the closures passed in stay stable across
// renders — that (plus memo) keeps cards from re-rendering on unrelated board state
// (filter menus, drag start/stop). onHover prefetches the task detail route.
const CardInner = memo(function CardInner({
  task,
  departmentId,
  onReassign,
  onOpen,
  onHover,
}: {
  task: Task;
  departmentId: string | null;
  onReassign: (taskId: string, assigneeId: string | null) => void;
  onOpen: (key: string) => void;
  onHover?: (key: string) => void;
}) {
  const labels = task.labels ?? [];
  const labelEls =
    labels.length > 0 ? (
      <div className="tc-labels">
        {labels.map((l) => (
          <span className="tlabel" key={l}>
            <span className="d" style={{ background: labelColor(l) }} />
            {l}
          </span>
        ))}
      </div>
    ) : null;

  const handleOpen = () => onOpen(task.key);
  const handleHover = onHover ? () => onHover(task.key) : undefined;
  const handlePick = (assigneeId: string | null) => onReassign(task.id, assigneeId);

  if (task.locked) {
    return (
      <div className="tcard locked" data-key={task.key} onClick={handleOpen} onMouseEnter={handleHover}>
        <div className="tc-top">
          <span className={`pri ${task.priority}`} />
          <span className="tc-key">{task.key}</span>
          <span className="spacer" />
          <span className="lockwrap" onClick={(e) => e.stopPropagation()}>
            <span className="tc-lock">
              <Icon name="lock" />
              Locked
            </span>
            <span className="tip">Blocked by cross-department gate</span>
          </span>
        </div>
        <div className="tc-title">{task.title}</div>
        {labelEls}
        <div className="tc-foot">
          <span className="tc-sub">
            <Icon name="shield-alert" />
            Waiting on cross-dept gate
          </span>
          <span className="spacer" />
          <AssigneeTrigger currentAssigneeId={task.assignee_id} departmentId={departmentId} onPick={handlePick} disabled />
        </div>
      </div>
    );
  }

  return (
    <div className="tcard" data-key={task.key} onClick={handleOpen} onMouseEnter={handleHover}>
      <div className="tc-top">
        <span className={`pri ${task.priority}`} title={`${PRI_LABEL[task.priority]} priority`} />
        <span className="tc-key">{task.key}</span>
      </div>
      <div className="tc-title">{task.title}</div>
      {labelEls}
      <div className="tc-foot">
        <span className="spacer" />
        <AssigneeTrigger currentAssigneeId={task.assignee_id} departmentId={departmentId} onPick={handlePick} />
      </div>
    </div>
  );
});

/* Draggable wrapper — locked tasks (and viewers without move rights) render
 * without drag listeners. */
const DraggableCard = memo(function DraggableCard(
  props: {
    task: Task;
    departmentId: string | null;
    canMove: boolean;
    onReassign: (taskId: string, assigneeId: string | null) => void;
    onOpen: (key: string) => void;
    onHover?: (key: string) => void;
  }
) {
  const { task, canMove, departmentId, onReassign, onOpen, onHover } = props;
  const dragDisabled = task.locked || !canMove;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: dragDisabled,
  });
  return (
    <div
      ref={setNodeRef}
      {...(dragDisabled ? {} : listeners)}
      {...attributes}
      style={isDragging ? { opacity: 0 } : undefined}
    >
      <CardInner
        task={task}
        departmentId={departmentId}
        onReassign={onReassign}
        onOpen={onOpen}
        onHover={onHover}
      />
    </div>
  );
});

/* ---------- kanban column ---------- */
// Memoized: the per-column handlers take col.id and the card handlers are passed
// straight through, so a Column only re-renders when its own tasks/quick-add
// state change — not on every unrelated board re-render.
const Column = memo(function Column({
  col,
  tasks,
  departmentId,
  canWrite,
  canMove,
  qaOpen,
  qaValue,
  qaError,
  onToggleAdd,
  onQaChange,
  onQaSubmit,
  onReassign,
  onOpenTask,
  onHoverTask,
}: {
  col: { id: Status; dot: string };
  tasks: Task[];
  departmentId: string | null;
  canWrite: boolean;
  canMove: boolean;
  qaOpen: boolean;
  qaValue: string;
  qaError: string | null;
  onToggleAdd: (col: Status) => void;
  onQaChange: (col: Status, v: string) => void;
  onQaSubmit: (col: Status) => void;
  onReassign: (taskId: string, assigneeId: string | null) => void;
  onOpenTask: (key: string) => void;
  onHoverTask?: (key: string) => void;
}) {
  const { setNodeRef } = useDroppable({ id: col.id });
  const inputRef = useRef<HTMLInputElement>(null);
  const meta = TASK_STATUS[col.id];

  useEffect(() => {
    if (qaOpen) inputRef.current?.focus();
  }, [qaOpen]);

  return (
    <div ref={setNodeRef} className={`col${qaOpen ? " qa-open" : ""}`} data-col={col.id}>
      <div className="col-head">
        <span className="dotc" style={{ background: col.dot }} />
        <span className="ct">{meta.label}</span>
        <span className="cn">{tasks.length}</span>
        <span className="spacer" />
        {canWrite && (
          <button className="add" title="Add task" onClick={() => onToggleAdd(col.id)}>
            <Icon name="plus" />
          </button>
        )}
      </div>
      <div className="col-body">
        {tasks.map((t) => (
          <DraggableCard
            key={t.id}
            task={t}
            departmentId={departmentId}
            canMove={canMove}
            onReassign={onReassign}
            onOpen={onOpenTask}
            onHover={onHoverTask}
          />
        ))}
        {canWrite && (
          <div className="qa">
            <input
              ref={inputRef}
              value={qaValue}
              placeholder="Add a task…"
              onChange={(e) => onQaChange(col.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onQaSubmit(col.id);
                if (e.key === "Escape") onToggleAdd(col.id);
              }}
            />
            <span className="ret">↵</span>
          </div>
        )}
        {qaError && <div className="qa-error">{qaError}</div>}
      </div>
    </div>
  );
});

export default function WorkstreamBoardPage({ params }: { params: { key: string; dept: string } }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: org } = useOrg();
  const { data: projectData, isLoading: projLoading } = useProject(params.key);
  const { data: tasks, isLoading: tasksLoading } = useWorkstreamTasks(params.dept);
  const { data: profilesRaw } = useProfiles();

  const quickAdd = useQuickAddTask();
  const reassign = useReassignTask();
  const setStatus = useSetTaskStatus();

  const profiles = (profilesRaw ?? []) as Profile[];

  const node = useMemo(
    () => projectData?.nodes.find((n) => n.id === params.dept) ?? null,
    [projectData, params.dept]
  );
  const project = projectData?.project ?? null;
  const dept = node?.department ?? null;
  const health = project ? HEALTH[project.health] : null;

  // Manage affordances (quick-add, New task, Hand off, column +) are limited to
  // Admins and the Owner/PM of this workstream's department — task INSERT/handoff
  // RLS enforces the same on the server.
  const canWrite =
    me?.profile.org_role === "admin" ||
    (me?.memberships ?? []).some(
      (m) =>
        m.department_id === node?.department?.id && (m.dept_role === "owner" || m.dept_role === "pm")
    );

  // Move affordances (drag a card between columns, reassign) are open to any member
  // of this workstream's department, plus Admins. RLS allows the same when the org's
  // members_may_reassign policy is on (migration 18/41). Shareholders/non-members can't drag.
  const canMove =
    me?.profile.org_role === "admin" ||
    (me?.memberships ?? []).some((m) => m.department_id === node?.department?.id);

  // Local column membership for instant drag feedback; reconciled to server on each tasks refetch.
  const [board, setBoard] = useState<Record<string, Status>>({});
  useEffect(() => {
    if (!tasks) return;
    setBoard(Object.fromEntries(tasks.map((t) => [t.id, t.status])));
  }, [tasks]);

  // UI state
  const [activeId, setActiveId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState<null | "who" | "pri" | "label">(null);
  const [qaOpenCols, setQaOpenCols] = useState<Set<Status>>(() => new Set<Status>(["todo"]));
  const [qaValues, setQaValues] = useState<Record<string, string>>({});
  const [qaErrors, setQaErrors] = useState<Record<string, string>>({});
  // Board-level write feedback (failed drag / reassign, or an offline attempt).
  const [actionError, setActionError] = useState<string | null>(null);
  const [filters, setFilters] = useState<{ who: string | null; pri: string | null; label: string | null; q: string }>(
    { who: null, pri: null, label: null, q: "" }
  );
  const searchRef = useRef<HTMLInputElement>(null);

  const allLabels = useMemo(() => {
    const s = new Set<string>();
    (tasks ?? []).forEach((t) => (t.labels ?? []).forEach((l) => s.add(l)));
    Object.keys(LABEL_COLORS).forEach((l) => s.add(l));
    return Array.from(s);
  }, [tasks]);

  // "/" focuses search (mirrors the prototype shortcut).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (e.key === "/" && !(el && /input|textarea/i.test(el.tagName))) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const matches = useMemo(() => {
    return (t: Task) => {
      // Sub-tasks are shown inside their parent's slide-over, not as loose board cards.
      if (t.parent_task_id) return false;
      if (filters.who && t.assignee_id !== filters.who) return false;
      if (filters.pri && t.priority !== filters.pri) return false;
      if (filters.label && !(t.labels ?? []).includes(filters.label)) return false;
      if (filters.q && !`${t.title} ${t.key}`.toLowerCase().includes(filters.q.toLowerCase())) return false;
      return true;
    };
  }, [filters]);

  // Group tasks into their (locally-overridden) columns once per data/filter
  // change, instead of filtering + sorting the whole list 4× on every render.
  const tasksByCol = useMemo(() => {
    const out = {} as Record<Status, Task[]>;
    for (const c of COLUMNS) {
      out[c.id] = (tasks ?? [])
        .filter((t) => (board[t.id] ?? t.status) === c.id && matches(t))
        .sort((a, b) => a.position - b.position);
    }
    return out;
  }, [tasks, board, matches]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const activeTask = (tasks ?? []).find((t) => t.id === activeId) ?? null;

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }
  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const overId = e.over?.id ? String(e.over.id) : null;
    const taskId = String(e.active.id);
    if (!overId) return;
    // `over` is either a column droppable or another card; resolve to the target column.
    const targetCol: Status | null = COLUMNS.some((c) => c.id === overId)
      ? (overId as Status)
      : ((tasks ?? []).find((t) => t.id === overId)?.status ?? (board[overId] as Status) ?? null);
    if (!targetCol) return;
    const current = board[taskId] ?? (tasks ?? []).find((t) => t.id === taskId)?.status;
    if (current === targetCol) return;
    if (isOffline()) {
      setActionError(OFFLINE_MSG);
      return;
    }
    setActionError(null);
    setBoard((b) => ({ ...b, [taskId]: targetCol }));
    setStatus.mutate(
      { taskId, status: targetCol },
      {
        onError: () => {
          // The write failed (most often a connectivity blip). Drop the optimistic
          // override so the card snaps back to the server's column immediately,
          // instead of looking moved until the next refresh wipes it.
          setBoard((b) => {
            const next = { ...b };
            delete next[taskId];
            return next;
          });
          setActionError("Couldn’t move the task — check your connection and try again.");
        },
      }
    );
  }

  // Mirror per-render values into refs so the handlers below stay referentially
  // stable (empty deps). That's what lets the memoized Columns/cards skip
  // re-rendering on unrelated board state (filter menus, drag start/stop).
  const orgRef = useRef(org);
  orgRef.current = org;
  const projectRef = useRef(project);
  projectRef.current = project;
  const qaValuesRef = useRef(qaValues);
  qaValuesRef.current = qaValues;
  const quickAddRef = useRef(quickAdd);
  quickAddRef.current = quickAdd;
  const reassignRef = useRef(reassign);
  reassignRef.current = reassign;

  const submitQuickAdd = useCallback(
    (col: Status) => {
      const title = (qaValuesRef.current[col] ?? "").trim();
      const o = orgRef.current;
      const p = projectRef.current;
      if (!title || !o || !p) return;
      if (isOffline()) {
        // Keep the typed title so the user can retry once back online.
        setQaErrors((e) => ({ ...e, [col]: OFFLINE_MSG }));
        return;
      }
      setQaErrors((e) => ({ ...e, [col]: "" }));
      quickAddRef.current.mutate(
        { orgId: o.id, projectId: p.id, projectDepartmentId: params.dept, title, status: col },
        {
          onError: () =>
            setQaErrors((e) => ({
              ...e,
              [col]: "Couldn’t add the task — check your connection or permissions, then retry.",
            })),
        }
      );
      setQaValues((v) => ({ ...v, [col]: "" }));
    },
    [params.dept]
  );

  const toggleAdd = useCallback((col: Status) => {
    setQaOpenCols((prev) => {
      const next = new Set(prev);
      next.has(col) ? next.delete(col) : next.add(col);
      return next;
    });
  }, []);

  const handleQaChange = useCallback(
    (col: Status, v: string) => setQaValues((prev) => ({ ...prev, [col]: v })),
    []
  );
  const handleReassign = useCallback((taskId: string, assigneeId: string | null) => {
    if (isOffline()) {
      setActionError(OFFLINE_MSG);
      return;
    }
    setActionError(null);
    reassignRef.current.mutate(
      { taskId, assigneeId },
      {
        onError: () =>
          setActionError("Couldn’t update the assignee — check your connection and try again."),
      }
    );
  }, []);
  const handleOpenTask = useCallback((key: string) => router.push(`/tasks/${key}`), [router]);
  const handleHoverTask = useCallback((key: string) => router.prefetch(`/tasks/${key}`), [router]);

  const deptName = dept?.name ?? "Workstream";
  const deptColor = dept?.color ?? "var(--slate-500)";

  return (
    <div className="scr-board" style={{ display: "contents" }} onClick={() => setFilterOpen(null)}>
      {/* topbar */}
      <header className="topbar">
        <div className="crumbs" style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "var(--t-sm)" }}>
          <Link href="/" style={{ color: "var(--fg-muted)" }}>
            Portfolio
          </Link>
          <span style={{ color: "var(--fg-soft)" }}>/</span>
          <Link href={`/projects/${params.key}`} style={{ color: "var(--fg-muted)" }}>
            {project?.name ?? params.key}
          </Link>
          <span style={{ color: "var(--fg-soft)" }}>/</span>
          <span style={{ color: "var(--fg)", fontWeight: "var(--w-semibold)" }}>{deptName}</span>
        </div>
        <div className="spacer" />
      </header>

      {/* project sub-header */}
      <div className="proj-sub">
        <div className="ps-top">
          <span className={`ps-hdot ${health?.key ?? "g"}`} />
          <span className="ps-name">{project?.name ?? params.key}</span>
          <span className="ps-key">{project?.key ?? params.key}</span>
          <div className="ps-metrics">
            <div className="ps-metric">
              <span className="k">Health</span>
              <span className={`v ${health?.key === "a" ? "amber" : health?.key === "r" ? "red" : "green"}`}>
                {health?.label ?? "—"}
              </span>
            </div>
            <div className="ps-metric ps-prog">
              <span className="k">Progress</span>
              <span className="v">
                {node?.progress ?? 0}%
                <span className="track">
                  <span className="fill" style={{ width: `${node?.progress ?? 0}%` }} />
                </span>
              </span>
            </div>
            <div className="ps-metric">
              <span className="k">Target</span>
              <span className="v">
                {project?.target_date
                  ? new Date(project.target_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                  : "—"}
              </span>
            </div>
            {canWrite && (
              <div className="ps-actions">
                <button
                  className="btn btn-secondary"
                  onClick={() => openHandoffComposer({ fromDepartmentId: node?.department?.id })}
                >
                  <Icon name="arrow-right-left" />
                  Hand off
                </button>
                <button className="btn btn-primary" onClick={() => toggleAdd("todo")}>
                  <Icon name="plus" />
                  New task
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="proj-tabs">
          <Link className="ptab" href={`/projects/${params.key}`}>
            <Icon name="git-branch" />
            Flow
          </Link>
          <div className="ptab active">
            <Icon name="columns-3" />
            Board
          </div>
          <Link className="ptab" href="/handoffs">
            <Icon name="arrow-right-left" />
            Hand-offs
          </Link>
          <Link className="ptab" href={`/projects/${params.key}/files`}>
            <Icon name="folder" />
            Files
          </Link>
          <Link className="ptab" href={`/projects/${params.key}/activity`}>
            <Icon name="history" />
            Activity
          </Link>
        </div>
      </div>

      {/* filter bar */}
      <div className="board-bar" onClick={(e) => e.stopPropagation()}>
        <button className="dept-pill">
          <span className="sw" style={{ background: deptColor }} />
          {deptName}
          <span className="chev">
            <Icon name="chevrons-up-down" />
          </span>
        </button>
        <span className="bar-div" />
        <div className="filters">
          {/* Assignee */}
          <div className={`fdrop${filterOpen === "who" ? " open" : ""}`}>
            <button
              className={`fbtn${filters.who ? " set" : ""}`}
              onClick={() => setFilterOpen(filterOpen === "who" ? null : "who")}
            >
              <Icon name="user" />
              <span>{filters.who ? profiles.find((p) => p.id === filters.who)?.full_name ?? "Assignee" : "Assignee"}</span>
              <Icon name="chevron-down" />
            </button>
            <div className="fmenu">
              <div
                className={`fopt${!filters.who ? " sel" : ""}`}
                onClick={() => {
                  setFilters((f) => ({ ...f, who: null }));
                  setFilterOpen(null);
                }}
              >
                <span className="d" style={{ background: "var(--surface-sunken)", border: "1px solid var(--border)" }} />
                All assignees
                <Icon name="check" className="check" />
              </div>
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className={`fopt${filters.who === p.id ? " sel" : ""}`}
                  onClick={() => {
                    setFilters((f) => ({ ...f, who: p.id }));
                    setFilterOpen(null);
                  }}
                >
                  <span className="avatar sm" style={{ background: p.avatar_color }}>
                    {initials(p.full_name, p.email)}
                  </span>
                  <span>{p.full_name || p.email}</span>
                  <Icon name="check" className="check" />
                </div>
              ))}
            </div>
          </div>

          {/* Label */}
          <div className={`fdrop${filterOpen === "label" ? " open" : ""}`}>
            <button
              className={`fbtn${filters.label ? " set" : ""}`}
              onClick={() => setFilterOpen(filterOpen === "label" ? null : "label")}
            >
              <Icon name="tag" />
              <span>{filters.label || "Label"}</span>
              <Icon name="chevron-down" />
            </button>
            <div className="fmenu">
              <div
                className={`fopt${!filters.label ? " sel" : ""}`}
                onClick={() => {
                  setFilters((f) => ({ ...f, label: null }));
                  setFilterOpen(null);
                }}
              >
                All labels
                <Icon name="check" className="check" />
              </div>
              {allLabels.map((l) => (
                <div
                  key={l}
                  className={`fopt${filters.label === l ? " sel" : ""}`}
                  onClick={() => {
                    setFilters((f) => ({ ...f, label: l }));
                    setFilterOpen(null);
                  }}
                >
                  <span className="d" style={{ background: labelColor(l) }} />
                  {l}
                  <Icon name="check" className="check" />
                </div>
              ))}
            </div>
          </div>

          {/* Priority */}
          <div className={`fdrop${filterOpen === "pri" ? " open" : ""}`}>
            <button
              className={`fbtn${filters.pri ? " set" : ""}`}
              onClick={() => setFilterOpen(filterOpen === "pri" ? null : "pri")}
            >
              <Icon name="signal" />
              <span>{filters.pri ? PRI_LABEL[filters.pri] : "Priority"}</span>
              <Icon name="chevron-down" />
            </button>
            <div className="fmenu">
              <div
                className={`fopt${!filters.pri ? " sel" : ""}`}
                onClick={() => {
                  setFilters((f) => ({ ...f, pri: null }));
                  setFilterOpen(null);
                }}
              >
                All priorities
                <Icon name="check" className="check" />
              </div>
              {PRIS.map((p) => (
                <div
                  key={p}
                  className={`fopt${filters.pri === p ? " sel" : ""}`}
                  onClick={() => {
                    setFilters((f) => ({ ...f, pri: p }));
                    setFilterOpen(null);
                  }}
                >
                  <span className={`pri ${p}`} />
                  {PRI_LABEL[p]}
                  <Icon name="check" className="check" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="board-search">
          <Icon name="search" />
          <input
            ref={searchRef}
            placeholder="Search tasks"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
          <span className="k">/</span>
        </div>
      </div>

      {actionError && (
        <div className="qa-error" style={{ padding: "0 24px 8px" }} role="alert">
          {actionError}
        </div>
      )}

      {/* kanban */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="board" id="board" onClick={(e) => e.stopPropagation()}>
          {projLoading || tasksLoading ? (
            <span style={{ color: "var(--fg-muted)", fontSize: "var(--t-sm)", padding: "8px 2px" }}>
              Loading board…
            </span>
          ) : (
            COLUMNS.map((c) => (
              <Column
                key={c.id}
                col={c}
                tasks={tasksByCol[c.id]}
                departmentId={node?.department?.id ?? null}
                canWrite={canWrite}
                canMove={canMove}
                qaOpen={qaOpenCols.has(c.id)}
                qaValue={qaValues[c.id] ?? ""}
                qaError={qaErrors[c.id] || null}
                onToggleAdd={toggleAdd}
                onQaChange={handleQaChange}
                onQaSubmit={submitQuickAdd}
                onReassign={handleReassign}
                onOpenTask={handleOpenTask}
                onHoverTask={handleHoverTask}
              />
            ))
          )}
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="tcard dragging" data-key={activeTask.key}>
              <div className="tc-top">
                <span className={`pri ${activeTask.priority}`} />
                <span className="tc-key">{activeTask.key}</span>
              </div>
              <div className="tc-title">{activeTask.title}</div>
              {(activeTask.labels ?? []).length > 0 && (
                <div className="tc-labels">
                  {(activeTask.labels ?? []).map((l) => (
                    <span className="tlabel" key={l}>
                      <span className="d" style={{ background: labelColor(l) }} />
                      {l}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
