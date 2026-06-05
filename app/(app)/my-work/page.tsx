"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { AssigneeTrigger } from "@/components/AssigneePicker";
import { useMe, useMyWork, useHandoffs, useHandoffRequests, useNotifications } from "@/hooks/queries";
import { useReassignTask, useSetTaskStatus, useResolveHandoff, useReviewHandoffRequest } from "@/hooks/mutations";
import { useRealtimeHandoffRequests } from "@/hooks/realtime";
import { initials, relativeTime } from "@/lib/format";
import "@/styles/screens/mywork.css";
import "@/styles/screens/assignee.css";

/* Orbit — My Work. Ported from the design bundle's "Orbit My Work v2.html"
 * + orbit-mywork-v2.css/.js. A cross-project personal dashboard: a stat strip,
 * the tasks assigned to me grouped by status (inline status .dd + reassign +
 * quick-actions), the tasks blocked on a gate, the gates I personally need to
 * approve (boss-only), and my recent @mentions. The prototype's mock arrays
 * and preview state-switcher are dropped — the useMyWork / useHandoffs /
 * useNotifications queries drive loading / empty / populated. */

type WorkTask = NonNullable<ReturnType<typeof useMyWork>["data"]>["assigned"][number];

// task_priority (db) -> dot class + label for the .pri-label chip.
const PRI: Record<string, { cls: string; label: string }> = {
  low: { cls: "low", label: "Low" },
  med: { cls: "med", label: "Medium" },
  high: { cls: "high", label: "High" },
  urgent: { cls: "urgent", label: "Urgent" },
};

// The four task statuses, in the order the prototype groups them, with the
// dot/badge class the ported CSS expects ("prog" = doing, "review" = review).
const STATUSES: { id: "todo" | "doing" | "review" | "done"; cls: string; label: string }[] = [
  { id: "todo", cls: "todo", label: "To Do" },
  { id: "doing", cls: "prog", label: "In Progress" },
  { id: "review", cls: "review", label: "In Review" },
  { id: "done", cls: "done", label: "Done" },
];
const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
// Group ordering for the "Assigned to me" subgroups (done tasks fall through to last).
const GROUP_ORDER: WorkTask["status"][] = ["doing", "review", "todo", "done"];

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Human due label + soon/late class, matching the prototype's Today / Yesterday /
// weekday / month-day vocabulary. soon = due today, late = overdue.
function dueLabel(due: string | null, status: string): { text: string; cls: string } | null {
  if (!due) return null;
  const day = new Date(due);
  day.setHours(0, 0, 0, 0);
  const today = startOfToday();
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const isDone = status === "done";
  if (diff === 0) return { text: "Today", cls: isDone ? "" : "soon" };
  if (diff === -1) return { text: "Yesterday", cls: isDone ? "" : "late" };
  if (diff < -1) return { text: `${-diff} days ago`, cls: isDone ? "" : "late" };
  if (diff > 0 && diff < 7) return { text: day.toLocaleDateString(undefined, { weekday: "short" }), cls: "" };
  return { text: day.toLocaleDateString(undefined, { month: "short", day: "numeric" }), cls: "" };
}

/* My Work is a personal-task surface; a Shareholder has no assigned tasks and
 * the nav no longer links here. This thin wrapper bounces a shareholder who
 * lands on the URL directly back to the Portfolio, and only mounts the real
 * page for everyone else (keeping its hooks cleanly scoped to a child). */
export default function MyWorkPage() {
  const router = useRouter();
  const role = useMe().data?.profile?.org_role;
  useEffect(() => {
    if (role === "shareholder") router.replace("/");
  }, [role, router]);
  if (role === "shareholder") return null;
  return <MyWorkInner />;
}

function MyWorkInner() {
  const me = useMe().data ?? null;
  const { data, isLoading } = useMyWork();
  const { data: handoffs } = useHandoffs();
  const { data: handoffRequests } = useHandoffRequests();
  const { data: notifications } = useNotifications();
  useRealtimeHandoffRequests();

  const reassign = useReassignTask();
  const setStatus = useSetTaskStatus();
  const resolveHandoff = useResolveHandoff();
  const reviewRequest = useReviewHandoffRequest();

  const profile = me?.profile ?? null;
  const initialsText = profile ? initials(profile.full_name, profile.email) : "··";

  const assigned = data?.assigned ?? [];
  const blocked = data?.blocked ?? [];
  const counts = data?.counts ?? { assigned: 0, blocked: 0, dueToday: 0, overdue: 0 };

  // Gates I personally need to approve: pending approvals routed to a department
  // I lead (owner / pm). If I lead no department the section is hidden entirely.
  const myBossDeptIds = new Set(
    (me?.memberships ?? []).filter((m) => m.dept_role === "owner" || m.dept_role === "pm").map((m) => m.department_id),
  );
  const isBoss = myBossDeptIds.size > 0;
  const myGates = (handoffs ?? []).filter(
    (h) => h.status === "pending" && h.kind === "approval" && myBossDeptIds.has(h.to_department_id),
  );

  // Redirect requests from MY department's members, awaiting my approval before they
  // become a real cross-department hand-off.
  const myRequests = (handoffRequests ?? []).filter(
    (r) => r.status === "pending" && myBossDeptIds.has(r.from_department_id),
  );

  // The other approval differentiator, visible to ALL roles: my own work waiting on
  // someone else's sign-off — my dept's outgoing approval gates (waiting on the
  // target dept) plus my submitted redirect requests (waiting on my own boss).
  const myDeptIds = new Set((me?.memberships ?? []).map((m) => m.department_id));
  const awaitingGates = (handoffs ?? []).filter(
    (h) => h.status === "pending" && h.kind === "approval" && myDeptIds.has(h.from_department_id),
  );
  const myPendingRequests = (handoffRequests ?? []).filter(
    (r) => r.status === "pending" && r.requested_by === me?.profile?.id,
  );

  // Recent @mentions — chat mentions carry the conversation id on scope_id (scope
  // null); comment mentions carry a task id (scope 'task'). Chat ones link to the
  // conversation; the rest fall back to the notifications inbox.
  const mentions = (notifications?.items ?? []).filter((n) => n.type === "mention");

  const empty =
    assigned.length === 0 &&
    blocked.length === 0 &&
    awaitingGates.length === 0 &&
    myPendingRequests.length === 0 &&
    myGates.length === 0 &&
    myRequests.length === 0 &&
    mentions.length === 0;

  return (
    <>
      <header className="topbar">
        <div className="title">My Work</div>
        <div className="spacer" />
        <div className="search">
          <Icon name="search" />
          Search my work
          <span className="k">⌘K</span>
        </div>
        <span className="avatar sm" style={{ background: profile?.avatar_color ?? "var(--indigo-500)" }}>
          {initialsText}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="scr-mw">
            {isLoading ? (
              <LoadingSkeleton />
            ) : empty ? (
              <EmptyState />
            ) : (
              <div className="mw-live">
                {/* ===== SUMMARY STAT STRIP ===== */}
                <div className="stat-row">
                  <div className="scard">
                    <div className="k">
                      <Icon name="circle-user-round" />
                      Assigned
                    </div>
                    <div className="v">{counts.assigned}</div>
                    <div className="sub">Tasks owned by me</div>
                  </div>
                  <div className="scard warn">
                    <div className="k">
                      <Icon name="lock" />
                      Blocked
                    </div>
                    <div className="v">{counts.blocked}</div>
                    <div className="sub warn">Waiting on a gate</div>
                  </div>
                  <div className="scard">
                    <div className="k">
                      <Icon name="calendar-clock" />
                      Due today
                    </div>
                    <div className="v">{counts.dueToday}</div>
                    <div className="sub">
                      {new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
                    </div>
                  </div>
                  <div className="scard alert">
                    <div className="k">
                      <Icon name="alert-triangle" />
                      Overdue
                    </div>
                    <div className="v">{counts.overdue}</div>
                    <div className="sub crit">Resolve these first</div>
                  </div>
                </div>

                {/* ===== ASSIGNED TO ME ===== */}
                {assigned.length > 0 && <AssignedSection tasks={assigned} reassign={reassign} setStatus={setStatus} />}

                {/* ===== BLOCKED / WAITING ON A GATE ===== */}
                {blocked.length > 0 && <BlockedSection tasks={blocked} reassign={reassign} />}

                {/* ===== AWAITING APPROVAL (my work waiting on someone else) ===== */}
                {awaitingGates.length + myPendingRequests.length > 0 && (
                  <AwaitingSection gates={awaitingGates} requests={myPendingRequests} />
                )}

                {/* ===== GATES I NEED TO APPROVE (boss only) ===== */}
                {isBoss && myGates.length > 0 && (
                  <GatesSection gates={myGates} roleLabel={bossLabel(me)} resolve={resolveHandoff} />
                )}

                {/* ===== REDIRECT REQUESTS TO REVIEW (boss only) ===== */}
                {isBoss && myRequests.length > 0 && (
                  <RequestsSection requests={myRequests} roleLabel={bossLabel(me)} review={reviewRequest} />
                )}

                {/* ===== RECENT MENTIONS ===== */}
                {mentions.length > 0 && <MentionsSection mentions={mentions} />}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/* A short role line for the boss tag (e.g. "Owner" / "PM"). */
function bossLabel(me: ReturnType<typeof useMe>["data"]): string {
  const m = (me?.memberships ?? []).find((x) => x.dept_role === "owner" || x.dept_role === "pm");
  return m?.dept_role === "owner" ? "Department owner" : "Department PM";
}

/* ----------------------------- assigned to me ----------------------------- */

function AssignedSection({
  tasks,
  reassign,
  setStatus,
}: {
  tasks: WorkTask[];
  reassign: ReturnType<typeof useReassignTask>;
  setStatus: ReturnType<typeof useSetTaskStatus>;
}) {
  const projectCount = new Set(tasks.map((t) => t.project?.key).filter(Boolean)).size;

  // Group rows by status in the prototype's order; skip empty groups.
  const groups = GROUP_ORDER.map((status) => ({
    status,
    info: STATUS_BY_ID[status],
    rows: tasks.filter((t) => t.status === status),
  })).filter((g) => g.rows.length > 0);

  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Assigned to me</span>
        <span className="cnt">{tasks.length}</span>
        <span className="meta">
          <Icon name="folder-kanban" />
          {projectCount} project{projectCount === 1 ? "" : "s"}
        </span>
      </div>
      <div className="mw-card">
        {groups.map((g) => (
          <div key={g.status}>
            <div className="mw-grp">
              <span className={`gd ${g.info.cls}`} />
              <span className="gl">{g.info.label}</span>
              <span className="gc">{g.rows.length}</span>
            </div>
            {g.rows.map((t) => (
              <TaskRow key={t.id} task={t} reassign={reassign} setStatus={setStatus} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function TaskRow({
  task,
  reassign,
  setStatus,
}: {
  task: WorkTask;
  reassign: ReturnType<typeof useReassignTask>;
  setStatus: ReturnType<typeof useSetTaskStatus>;
}) {
  const pri = PRI[task.priority] ?? PRI.med;
  const due = dueLabel(task.due_date, task.status);

  return (
    <div className="wrow" data-st={STATUS_BY_ID[task.status]?.cls}>
      <StatusDropdown
        status={task.status}
        onPick={(next) => setStatus.mutate({ taskId: task.id, status: next })}
      />
      <div className="wproj">
        <div className="pn">{task.project?.name ?? "—"}</div>
        <div className="pk">{task.project?.key ?? ""}</div>
      </div>
      <div className="wttl">{task.title}</div>
      <div className="wpri">
        <span className="pri-label">
          <span className={`pri ${pri.cls}`} />
          {pri.label}
        </span>
      </div>
      <div className="wdept">
        {task.department && (
          <span className="dept">
            <span className="sw" style={{ background: task.department.color }} />
            <span className="nm">{task.department.name}</span>
          </span>
        )}
      </div>
      <div className={`wdue${due?.cls ? ` ${due.cls}` : ""}`}>{due?.text ?? ""}</div>
      <div className="wasn">
        <AssigneeTrigger
          currentAssigneeId={task.assignee_id}
          departmentId={task.department?.id ?? null}
          onPick={(id) => reassign.mutate({ taskId: task.id, assigneeId: id })}
        />
      </div>
      <QuickActions />
    </div>
  );
}

/* ---------------- inline status dropdown (.stdd → .st-menu) ---------------- */

function StatusDropdown({
  status,
  onPick,
}: {
  status: "todo" | "doing" | "review" | "done";
  onPick: (next: "todo" | "doing" | "review" | "done") => void;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const cur = STATUS_BY_ID[status];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      const below = window.innerHeight - r.bottom;
      setUp(below < 240 && r.top > below);
    }
    setOpen((o) => !o);
  };

  return (
    <div className={`stdd${open ? " open" : ""}${up ? " up" : ""}`} data-status={cur.cls} ref={ref}>
      <button className="st-trig" aria-haspopup="menu" onClick={toggle}>
        <span className={`badge ${cur.cls}`}>
          <span className="d" />
          {cur.label}
        </span>
        <Icon name="chevron-down" className="chev" />
      </button>
      <div className="st-menu" role="menu">
        <div className="mh">Set status</div>
        {STATUSES.map((s) => (
          <div
            key={s.id}
            className={`st-opt${s.id === status ? " cur" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              if (s.id !== status) onPick(s.id);
            }}
          >
            <span className={`d ${s.cls}`} />
            <span className="nm">{s.label}</span>
            <Icon name="check" className="check" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- quick-actions (.qadd → .qa-menu) ----------------
 * Visual-only menu ported from the prototype (Open task / Change due date /
 * Mute updates have no backend yet — see docs/design-gaps). The live actions
 * (reassign / set status) already have dedicated controls on the row, so this
 * menu mirrors the design without re-wiring them. */
function QuickActions() {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      const below = window.innerHeight - r.bottom;
      setUp(below < 200 && r.top > below);
    }
    setOpen((o) => !o);
  };

  return (
    <div className={`qadd${open ? " open" : ""}${up ? " up" : ""}`} ref={ref}>
      <button className="qa-trig" aria-haspopup="menu" aria-label="Quick actions" onClick={toggle}>
        <Icon name="more-horizontal" />
      </button>
      <div className="qa-menu" role="menu">
        <div className="qa-opt">
          <Icon name="square-arrow-out-up-right" />
          Open task
        </div>
        <div className="qa-opt">
          <Icon name="user-round-cog" />
          Reassign…
        </div>
        <div className="qa-opt">
          <Icon name="calendar-clock" />
          Change due date
        </div>
        <div className="qa-sep" />
        <div className="qa-opt">
          <Icon name="bell-off" />
          Mute updates
        </div>
      </div>
    </div>
  );
}

/* ---------------- blocked / waiting on a gate ---------------- */

function BlockedSection({ tasks, reassign }: { tasks: WorkTask[]; reassign: ReturnType<typeof useReassignTask> }) {
  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Blocked · waiting on a gate</span>
        <span className="cnt">{tasks.length}</span>
        <span className="meta">
          <Icon name="lock" />
          Can&apos;t start until cleared
        </span>
      </div>
      <div className="mw-card">
        {tasks.map((t) => {
          const pri = PRI[t.priority] ?? PRI.med;
          const due = dueLabel(t.due_date, t.status);
          return (
            <div className="wrow blk" data-st="block" key={t.id}>
              <div className="stdd-static">
                <span className="badge block">
                  <Icon name="lock" />
                  Blocked
                </span>
              </div>
              <div className="wproj">
                <div className="pn">{t.project?.name ?? "—"}</div>
                <div className="pk">{t.project?.key ?? ""}</div>
              </div>
              <div className="wttl">{t.title}</div>
              <div className="wpri">
                <span className="pri-label">
                  <span className={`pri ${pri.cls}`} />
                  {pri.label}
                </span>
              </div>
              <div className="wdept">
                {t.department && (
                  <span className="gate pending">
                    <Icon name="shield-check" />
                    <span className="label">{t.department.name}</span>
                  </span>
                )}
              </div>
              <div className={`wdue${due?.cls ? ` ${due.cls}` : ""}`}>{due?.text ?? ""}</div>
              <div className="wasn">
                <AssigneeTrigger
                  currentAssigneeId={t.assignee_id}
                  departmentId={t.department?.id ?? null}
                  onPick={(id) => reassign.mutate({ taskId: t.id, assigneeId: id })}
                />
              </div>
              <QuickActions />
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- gates I need to approve (boss only) ---------------- */

type Handoff = NonNullable<ReturnType<typeof useHandoffs>["data"]>[number];

function GatesSection({
  gates,
  roleLabel,
  resolve,
}: {
  gates: Handoff[];
  roleLabel: string;
  resolve: ReturnType<typeof useResolveHandoff>;
}) {
  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Gates I need to approve</span>
        <span className="cnt">{gates.length}</span>
        <span className="boss">
          <Icon name="shield" />
          {roleLabel}
        </span>
      </div>
      <div className="mw-card">
        {gates.map((g) => (
          <GateRow key={g.id} gate={g} resolve={resolve} />
        ))}
      </div>
    </section>
  );
}

function GateRow({ gate, resolve }: { gate: Handoff; resolve: ReturnType<typeof useResolveHandoff> }) {
  // Once resolved, mirror the prototype's settled state in place.
  const [settled, setSettled] = useState<"approve" | "reject" | null>(null);
  const requested = relativeTime(gate.created_at);

  const decide = (decision: "approve" | "reject") => {
    setSettled(decision);
    resolve.mutate({ handoffId: gate.id, decision });
  };

  return (
    <div className="grow">
      <span className={`gate ${settled === "approve" ? "approved" : settled === "reject" ? "rejected" : "pending"}`}>
        <Icon name={settled === "approve" ? "check" : settled === "reject" ? "x" : "git-pull-request-arrow"} />
        {settled === "approve" ? "Approved" : settled === "reject" ? "Rejected" : "Pending"}
      </span>
      <span className="gflow">
        {gate.fromDept && (
          <span className="dept">
            <span className="sw" style={{ background: gate.fromDept.color }} />
            <span className="nm">{gate.fromDept.name}</span>
          </span>
        )}
        <span className="arr">
          <Icon name="arrow-right" />
        </span>
        {gate.toDept && (
          <span className="dept">
            <span className="sw" style={{ background: gate.toDept.color }} />
            <span className="nm">{gate.toDept.name}</span>
          </span>
        )}
      </span>
      <div className="greq">
        <div className="gt">{gate.title}</div>
        <div className="gs">
          {gate.project && <span className="pk">{gate.project.name}</span>}
          {gate.project && <span className="sep">·</span>}
          <span>requested {requested}</span>
        </div>
      </div>
      <div className="gacts">
        {settled ? (
          <span style={{ fontSize: "var(--t-xs)", color: "var(--fg-soft)" }}>
            {settled === "approve" ? "Handed off · just now" : "Sent back · just now"}
          </span>
        ) : (
          <>
            <button className="btn btn-secondary sm" onClick={() => decide("reject")} disabled={resolve.isPending}>
              <Icon name="x" />
              Reject
            </button>
            <button className="btn btn-primary sm" onClick={() => decide("approve")} disabled={resolve.isPending}>
              <Icon name="check" />
              Approve
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- redirect requests to review (boss only) ----------------
 * Member-submitted requests from my department, awaiting my approval before they
 * become a real cross-department hand-off. Mirrors the GateRow flow; Approve calls
 * review_handoff_request which creates the hand-off server-side. */

type HandoffRequest = NonNullable<ReturnType<typeof useHandoffRequests>["data"]>[number];

function RequestsSection({
  requests,
  roleLabel,
  review,
}: {
  requests: HandoffRequest[];
  roleLabel: string;
  review: ReturnType<typeof useReviewHandoffRequest>;
}) {
  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Redirect requests to review</span>
        <span className="cnt">{requests.length}</span>
        <span className="boss">
          <Icon name="shield" />
          {roleLabel}
        </span>
      </div>
      <div className="mw-card">
        {requests.map((r) => (
          <RequestRow key={r.id} request={r} review={review} />
        ))}
      </div>
    </section>
  );
}

function RequestRow({ request, review }: { request: HandoffRequest; review: ReturnType<typeof useReviewHandoffRequest> }) {
  const [settled, setSettled] = useState<"approve" | "reject" | null>(null);
  const requested = relativeTime(request.created_at);
  const who = request.requester?.full_name || request.requester?.email || "A teammate";

  const decide = (decision: "approve" | "reject") => {
    setSettled(decision);
    review.mutate({ requestId: request.id, decision });
  };

  return (
    <div className="grow">
      <span className={`gate ${settled === "approve" ? "approved" : settled === "reject" ? "rejected" : "pending"}`}>
        <Icon name={settled === "approve" ? "check" : settled === "reject" ? "x" : "git-pull-request-arrow"} />
        {settled === "approve" ? "Approved" : settled === "reject" ? "Rejected" : "Pending"}
      </span>
      <span className="gflow">
        {request.fromDept && (
          <span className="dept">
            <span className="sw" style={{ background: request.fromDept.color }} />
            <span className="nm">{request.fromDept.name}</span>
          </span>
        )}
        <span className="arr">
          <Icon name="arrow-right" />
        </span>
        {request.toDept && (
          <span className="dept">
            <span className="sw" style={{ background: request.toDept.color }} />
            <span className="nm">{request.toDept.name}</span>
          </span>
        )}
      </span>
      <div className="greq">
        <div className="gt">{request.title}</div>
        <div className="gs">
          <span>{who}</span>
          <span className="sep">·</span>
          {request.project && <span className="pk">{request.project.name}</span>}
          {request.project && <span className="sep">·</span>}
          <span>{request.kind === "approval" ? "approval gate" : "hand-off"}</span>
          <span className="sep">·</span>
          <span>requested {requested}</span>
        </div>
      </div>
      <div className="gacts">
        {settled ? (
          <span style={{ fontSize: "var(--t-xs)", color: "var(--fg-soft)" }}>
            {settled === "approve" ? "Handed off · just now" : "Declined · just now"}
          </span>
        ) : (
          <>
            <button className="btn btn-secondary sm" onClick={() => decide("reject")} disabled={review.isPending}>
              <Icon name="x" />
              Reject
            </button>
            <button className="btn btn-primary sm" onClick={() => decide("approve")} disabled={review.isPending}>
              <Icon name="check" />
              Approve &amp; hand off
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- awaiting approval (all roles) ----------------
 * The second differentiator: my OWN work waiting on someone else's sign-off.
 * Read-only — the current user is not the approver here, so the rows mirror
 * GateRow / RequestRow's flow markup but swap the approve/reject actions for a
 * muted "Waiting" indicator. Combines my dept's outgoing approval gates (waiting
 * on the target dept) and my submitted redirect requests (waiting on my boss). */

function AwaitingSection({ gates, requests }: { gates: Handoff[]; requests: HandoffRequest[] }) {
  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Awaiting approval</span>
        <span className="cnt">{gates.length + requests.length}</span>
        <span className="meta">
          <Icon name="clock" />
          Waiting on another team
        </span>
      </div>
      <div className="mw-card">
        {gates.map((g) => (
          <AwaitingGateRow key={g.id} gate={g} />
        ))}
        {requests.map((r) => (
          <AwaitingRequestRow key={r.id} request={r} />
        ))}
      </div>
    </section>
  );
}

function AwaitingGateRow({ gate }: { gate: Handoff }) {
  const requested = relativeTime(gate.created_at);
  return (
    <div className="grow">
      <span className="gate pending">
        <Icon name="clock" />
        Waiting
      </span>
      <span className="gflow">
        {gate.fromDept && (
          <span className="dept">
            <span className="sw" style={{ background: gate.fromDept.color }} />
            <span className="nm">{gate.fromDept.name}</span>
          </span>
        )}
        <span className="arr">
          <Icon name="arrow-right" />
        </span>
        {gate.toDept && (
          <span className="dept">
            <span className="sw" style={{ background: gate.toDept.color }} />
            <span className="nm">{gate.toDept.name}</span>
          </span>
        )}
      </span>
      <div className="greq">
        <div className="gt">{gate.title}</div>
        <div className="gs">
          {gate.project && <span className="pk">{gate.project.name}</span>}
          {gate.project && <span className="sep">·</span>}
          <span>requested {requested}</span>
        </div>
      </div>
      <div className="gacts">
        <span style={{ fontSize: "var(--t-xs)", color: "var(--fg-soft)" }}>
          Awaiting {gate.toDept?.name ?? "the other team"}
        </span>
      </div>
    </div>
  );
}

function AwaitingRequestRow({ request }: { request: HandoffRequest }) {
  const requested = relativeTime(request.created_at);
  return (
    <div className="grow">
      <span className="gate pending">
        <Icon name="clock" />
        Waiting
      </span>
      <span className="gflow">
        {request.fromDept && (
          <span className="dept">
            <span className="sw" style={{ background: request.fromDept.color }} />
            <span className="nm">{request.fromDept.name}</span>
          </span>
        )}
        <span className="arr">
          <Icon name="arrow-right" />
        </span>
        {request.toDept && (
          <span className="dept">
            <span className="sw" style={{ background: request.toDept.color }} />
            <span className="nm">{request.toDept.name}</span>
          </span>
        )}
      </span>
      <div className="greq">
        <div className="gt">{request.title}</div>
        <div className="gs">
          <span>You</span>
          <span className="sep">·</span>
          {request.project && <span className="pk">{request.project.name}</span>}
          {request.project && <span className="sep">·</span>}
          <span>{request.kind === "approval" ? "approval gate" : "hand-off"}</span>
          <span className="sep">·</span>
          <span>requested {requested}</span>
        </div>
      </div>
      <div className="gacts">
        <span style={{ fontSize: "var(--t-xs)", color: "var(--fg-soft)" }}>Awaiting your boss</span>
      </div>
    </div>
  );
}

/* ---------------- recent mentions ---------------- */

type Notif = NonNullable<ReturnType<typeof useNotifications>["data"]>["items"][number];

function MentionsSection({ mentions }: { mentions: Notif[] }) {
  return (
    <section className="mw-sec">
      <div className="mw-sec-head">
        <span className="lbl">Recent mentions</span>
        <span className="cnt">{mentions.length}</span>
        <span className="meta">
          <Icon name="arrow-up-right" />
          Open in Messages
        </span>
      </div>
      <div className="mw-card mentions">
        {mentions.map((n) => {
          // Chat mentions carry the conversation on scope_id (scope null).
          const isChat = n.scope === null && !!n.scope_id;
          const href = isChat ? `/messages/${n.scope_id}` : "/notifications";
          const actorName = n.actor?.full_name || n.actor?.email || "Someone";
          return (
            <Link
              key={n.id}
              className={`mrow${n.read_at ? "" : " unread"}`}
              href={href}
            >
              <span className="avatar xs" style={{ background: n.actor?.avatar_color ?? "var(--slate-500)" }}>
                {initials(n.actor?.full_name, n.actor?.email)}
              </span>
              <div className="mbody">
                <div className="mtop">
                  <span className="mfrom">{actorName}</span>
                  <span className="mch">
                    <Icon name={isChat ? "hash" : "list-checks"} />
                    {isChat ? "Messages" : "Task comment"}
                  </span>
                </div>
                <div className="mtxt">{n.body}</div>
              </div>
              <span className="mtime">{relativeTime(n.created_at)}</span>
              <span className="mgo">
                <Icon name="chevron-right" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- loading + empty states ---------------- */

function LoadingSkeleton() {
  return (
    <div className="mw-skel" aria-hidden="true">
      <div className="sk-strip">
        {[0, 1, 2, 3].map((i) => (
          <div className="sk-card" key={i}>
            <div className="sk l1" />
            <div className="sk l2" />
            <div className="sk l3" />
          </div>
        ))}
      </div>
      <div className="sk sk-head" />
      <div className="sk-list">
        {["80%", "66%", "72%", "58%", "70%"].map((w, i) => (
          <div className="sk-row" key={i}>
            <div className="sk pill" style={{ width: 84 }} />
            <div className="sk" style={{ width: 110 }} />
            <div className="sk t" style={{ width: w }} />
            <div className="sk" style={{ width: 60 }} />
            <div className="sk pill" style={{ width: 96 }} />
            <div className="sk" style={{ width: 48 }} />
            <div className="sk av" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mw-stage">
      <div className="mw-empty-wrap">
        <div className="empty">
          <div className="art">
            <Icon name="circle-check-big" />
          </div>
          <div className="et">You&apos;re all caught up</div>
          <div className="es">
            Nothing assigned, blocked, or waiting on your approval right now. When work is handed to you or a gate
            clears, it&apos;ll land here.
          </div>
        </div>
      </div>
    </div>
  );
}
