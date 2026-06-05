"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import {
  useDepartments,
  useProjects,
  useOrg,
  useHandoffs,
  useDepartmentChannel,
  useDeptManagerData,
  useMe,
} from "@/hooks/queries";
import ConversationPane from "@/components/conversation/ConversationPane";
import { useReassignTask, useQuickAddTask } from "@/hooks/mutations";
import { initials, shortDate, isOverdue, TASK_STATUS } from "@/lib/format";
import "@/styles/screens/manager.css";

/* Department Manager dashboard. Ported from the Orbit prototype:
 * top stat row, team-workload rows (per-member task counts), a cross-project
 * task table with inline reassign, and a needs-attention panel.
 * The prototype's mock arrays are replaced with the dept's real tasks: we read
 * the department's project_department rows, then every task in them, and derive
 * stats / workload / attention from that set. */

const RANGES = ["This week", "This month", "This quarter", "All time"];
const CAP = 5; // active-task capacity per person

// Active-task capacity bucket for a member's open workload.
function capBucket(n: number): "over" | "balanced" | "light" {
  if (n >= CAP) return "over";
  if (n >= 3) return "balanced";
  return "light";
}
const CAP_LABEL = { over: "Overloaded", balanced: "Balanced", light: "Light" } as const;

export default function DepartmentManagerPage({ params }: { params: { id: string } }) {
  const deptId = params.id;
  const router = useRouter();

  const { data: departments, isLoading: deptLoading } = useDepartments();
  const { data: projectsData } = useProjects();
  const { data: org } = useOrg();
  const { data: handoffs } = useHandoffs();
  const { data: deptData, isLoading: tasksLoading } = useDeptManagerData(deptId);
  const { data: deptChannel } = useDepartmentChannel(deptId);
  const me = useMe().data;

  const reassign = useReassignTask();
  const quickAdd = useQuickAddTask();

  const [view, setView] = useState<"overview" | "chat">("overview");
  const [memberFilter, setMemberFilter] = useState<string | null>(null);
  const [openReassign, setOpenReassign] = useState<string | null>(null);
  const [range, setRange] = useState("This week");
  const [rangeOpen, setRangeOpen] = useState(false);
  const [qaTitle, setQaTitle] = useState("");
  const [qaProj, setQaProj] = useState("");
  const [qaWho, setQaWho] = useState("");

  // Close the inline reassign / range menus on outside click or Escape.
  useEffect(() => {
    if (!openReassign && !rangeOpen) return;
    function onDown(e: MouseEvent) {
      const el = e.target as HTMLElement;
      if (!el.closest(".rdrop") && !el.closest(".range")) {
        setOpenReassign(null);
        setRangeOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenReassign(null);
        setRangeOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openReassign, rangeOpen]);

  const dept = useMemo(
    () => (departments ?? []).find((d) => d.id === deptId) ?? null,
    [departments, deptId]
  );

  // Only an Admin, or an Owner/PM of this department, can use the manager controls.
  const isAdmin = me?.profile.org_role === "admin";
  const isDeptBoss = (me?.memberships ?? []).some(
    (m) => m.department_id === deptId && (m.dept_role === "owner" || m.dept_role === "pm"),
  );
  const canManage = isAdmin || isDeptBoss;

  // Team = department members with a resolved profile.
  const team = useMemo(
    () => (dept?.members ?? []).filter((m) => m.profile),
    [dept]
  );

  const projects = projectsData?.projects ?? [];
  const projById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const tasks = deptData?.tasks ?? [];
  const pds = deptData?.pds ?? [];

  // First project_department for a given project (quick-add target within this dept).
  const pdByProject = useMemo(() => {
    const m = new Map<string, string>();
    for (const pd of pds) if (!m.has(pd.project_id)) m.set(pd.project_id, pd.id);
    return m;
  }, [pds]);

  // Distinct projects this department actually works on (for quick-add select).
  const deptProjects = useMemo(
    () =>
      Array.from(pdByProject.keys())
        .map((pid) => projById.get(pid))
        .filter(Boolean) as { id: string; key: string; name: string }[],
    [pdByProject, projById]
  );

  const profileById = useMemo(
    () => new Map(team.map((m) => [m.profile!.id, m.profile!])),
    [team]
  );

  // ----- top stats -----
  const open = tasks.filter((t) => t.status !== "done").length;
  const inProgress = tasks.filter((t) => t.status === "doing").length;
  const blocked = tasks.filter((t) => t.locked).length;

  // ----- filtered table rows -----
  const rows = tasks.filter((t) => !memberFilter || t.assignee_id === memberFilter);

  const filterName =
    memberFilter && profileById.get(memberFilter)
      ? profileById.get(memberFilter)!.full_name || profileById.get(memberFilter)!.email
      : "";

  // ----- needs attention (derived) -----
  const attention = useMemo(() => {
    type Item = { kind: "over" | "blocked" | "approval"; ic: string; t: string; s: string };
    const items: Item[] = [];
    for (const t of tasks) {
      if (t.status !== "done" && isOverdue(t.due_date)) {
        const who = t.assignee_id ? profileById.get(t.assignee_id) : null;
        const name = who ? who.full_name || who.email : "Unassigned";
        items.push({ kind: "over", ic: "alarm-clock", t: t.title, s: `${t.key} · overdue · ${name}` });
      }
    }
    for (const t of tasks) {
      if (t.locked) {
        const proj = projById.get(t.project_id);
        items.push({ kind: "blocked", ic: "lock", t: t.title, s: `${t.key} · locked${proj ? ` · ${proj.name}` : ""}` });
      }
    }
    for (const h of handoffs ?? []) {
      if (h.to_department_id === deptId && h.status === "pending" && h.kind === "approval") {
        items.push({
          kind: "approval",
          ic: "git-pull-request-arrow",
          t: h.title,
          s: `${h.fromDept?.name ?? "Another team"}${h.project ? ` · ${h.project.name}` : ""}`,
        });
      }
    }
    return items;
  }, [tasks, handoffs, profileById, projById, deptId]);

  const KIND_LABEL = { over: "Overdue", blocked: "Blocked", approval: "Approval" } as const;

  // ----- quick-add -----
  function submitQuickAdd() {
    const title = qaTitle.trim();
    if (!title || !org) return;
    const projectId = qaProj || deptProjects[0]?.id;
    if (!projectId) return;
    const projectDepartmentId = pdByProject.get(projectId);
    if (!projectDepartmentId) return;
    quickAdd.mutate(
      {
        orgId: org.id,
        projectId,
        projectDepartmentId,
        title,
        assigneeId: qaWho || null,
      },
      { onSuccess: () => setQaTitle("") }
    );
  }

  const deptColor = dept?.color ?? "var(--blue-500)";

  // ---- permission gate: non-managers see a permission empty state ----
  if (!deptLoading && !canManage) {
    return (
      <div className="scr-manager">
        <header className="topbar">
          <div className="mgr-head">
            <span className="mgr-dept">
              <span className="sw" style={{ background: deptColor }}></span>
              <span className="nm">{dept?.name ?? "Department"}</span>
            </span>
            <span className="mgr-tag">Manager view</span>
          </div>
          <div className="spacer"></div>
          <span className="avatar sm" style={{ background: "var(--blue-600)" }}>
            {dept?.owner ? initials(dept.owner.full_name, dept.owner.email) : "JL"}
          </span>
        </header>
        <div className="page">
          <div className="page-inner">
            <div className="panel">
              <div className="empty">
                <div className="art">
                  <Icon name="lock" />
                </div>
                <div className="et">You can&apos;t manage this department</div>
                <div className="es">
                  Only an Owner or PM of {dept?.name ?? "this department"} — or an organization
                  Admin — can add tasks, reassign work, or act on hand-offs from here.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scr-manager">
      <header className="topbar">
        <div className="mgr-head">
          <span className="mgr-dept">
            <span className="sw" style={{ background: deptColor }}></span>
            <span className="nm">{dept?.name ?? "Department"}</span>
          </span>
          <span className="mgr-tag">Manager view</span>
        </div>
        <div className="spacer"></div>
        <button
          className={`btn ${view === "overview" ? "btn-primary" : "btn-secondary"} sm`}
          onClick={() => setView("overview")}
        >
          <Icon name="gauge" />
          Overview
        </button>
        <button
          className={`btn ${view === "chat" ? "btn-primary" : "btn-secondary"} sm`}
          onClick={() => setView("chat")}
        >
          <Icon name="messages-square" />
          Chat
        </button>
        <div className={`range${rangeOpen ? " open" : ""}`}>
          <button className="range-btn" onClick={() => setRangeOpen((o) => !o)}>
            <Icon name="calendar-range" />
            <span>{range}</span>
            <Icon name="chevron-down" />
          </button>
          <div className="range-menu">
            {RANGES.map((r) => (
              <div
                key={r}
                className={`range-opt${r === range ? " sel" : ""}`}
                onClick={() => {
                  setRange(r);
                  setRangeOpen(false);
                }}
              >
                {r}
                <Icon name="check" className="check" />
              </div>
            ))}
          </div>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => document.getElementById("qa-title")?.focus()}
        >
          <Icon name="plus" />
          New task
        </button>
        <span className="avatar sm" style={{ background: "var(--blue-600)" }}>
          {dept?.owner ? initials(dept.owner.full_name, dept.owner.email) : "JL"}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          {view === "chat" ? (
            /* Department channel chat — reuses the panel chrome of this page. */
            <div className="panel" style={{ overflow: "hidden" }}>
              {deptChannel ? (
                <ConversationPane conversationId={deptChannel.id} />
              ) : (
                <div style={{ padding: "16px", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                  No channel for this department yet.
                </div>
              )}
            </div>
          ) : (
          <>
          {/* ===== STATS ===== */}
          <div className="stat-row" id="stat-row">
            <div className="scard">
              <div className="k">
                <Icon name="circle-dot" />
                Open tasks
              </div>
              <div className="v">{tasksLoading ? "—" : open}</div>
              <div className="sub">across {deptProjects.length} projects</div>
            </div>
            <div className="scard">
              <div className="k">
                <Icon name="loader" />
                In progress
              </div>
              <div className="v">{tasksLoading ? "—" : inProgress}</div>
              <div className="sub">actively worked</div>
            </div>
            <div className="scard">
              <div className="k">
                <Icon name="lock" />
                Blocked / locked
              </div>
              <div className="v" style={{ color: "var(--st-rej-fg)" }}>
                {tasksLoading ? "—" : blocked}
              </div>
              <div className="sub crit">waiting on gates</div>
            </div>
            <div className="scard">
              <div className="k">
                <Icon name="check-check" />
                Completed
              </div>
              <div className="v">{tasksLoading ? "—" : tasks.filter((t) => t.status === "done").length}</div>
              <div className="sub">done this department</div>
            </div>
            <div className="scard">
              <div className="k">
                <Icon name="inbox" />
                Approvals waiting on us
              </div>
              <div className="v">{attention.filter((a) => a.kind === "approval").length}</div>
              <div className="sub warn">hand-offs to accept</div>
            </div>
          </div>

          <div className="mgr-cols">
            {/* left: team + tasks */}
            <div className="stack">
              <div className="panel">
                <div className="panel-head">
                  <div className="t">Team workload</div>
                  <span
                    className="n"
                    style={{ background: "none", border: 0, color: "var(--fg-soft)", fontWeight: "var(--w-medium)" }}
                  >
                    {team.length} members
                  </span>
                </div>
                <div id="team">
                  {deptLoading && (
                    <div style={{ padding: "16px", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                      Loading team…
                    </div>
                  )}
                  {!deptLoading && team.length === 0 && (
                    <div style={{ padding: "16px", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                      No members in this department.
                    </div>
                  )}
                  {team.map((m) => {
                    const p = m.profile!;
                    const mine = tasks.filter((t) => t.assignee_id === p.id);
                    const active = mine.filter((t) => t.status !== "done");
                    const prog = active.filter((t) => t.status === "doing").length;
                    const todo = active.filter((t) => t.status === "todo").length;
                    const review = active.filter((t) => t.status === "review").length;
                    const n = active.length;
                    const cap = capBucket(n);
                    const w = Math.min(100, Math.round((n / 6) * 100));
                    const name = p.full_name || p.email;
                    return (
                      <div
                        key={m.id}
                        className={`mrow${memberFilter === p.id ? " active" : ""}`}
                        onClick={() => setMemberFilter((cur) => (cur === p.id ? null : p.id))}
                      >
                        <div className="m-who">
                          <span className="avatar sm" style={{ background: p.avatar_color }}>
                            {initials(p.full_name, p.email)}
                          </span>
                          <div>
                            <div className="nm">{name}</div>
                            <div className="role">{m.dept_role}</div>
                          </div>
                        </div>
                        <div className="m-counts">
                          <span className="mc">
                            <span className="d" style={{ background: "var(--st-prog-dot)" }}></span>
                            {prog}
                          </span>
                          <span className="mc">
                            <span className="d" style={{ background: "var(--slate-400)" }}></span>
                            {todo}
                          </span>
                          <span className="mc">
                            <span className="d" style={{ background: "var(--st-wait-dot)" }}></span>
                            {review}
                          </span>
                          <span className="mc" style={{ color: "var(--fg-soft)" }}>
                            {n} active
                          </span>
                        </div>
                        <div className="m-bar">
                          <div className={`fill ${cap}`} style={{ width: `${w}%` }}></div>
                        </div>
                        <span className={`cap-tag ${cap}`}>
                          <span className="d" style={{ background: "currentColor" }}></span>
                          {CAP_LABEL[cap]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="panel">
                <div className="panel-head">
                  <div className="t">All department tasks</div>
                  <span className="n" id="tt-count">
                    {rows.length}
                  </span>
                </div>
                <div className={`filt-banner${memberFilter ? " show" : ""}`} id="filt-banner">
                  <Icon name="filter" size={14} />
                  Showing <b id="filt-name">{filterName}</b>'s tasks
                  <span className="clear" onClick={() => setMemberFilter(null)}>
                    <Icon name="x" />
                    Clear
                  </span>
                </div>
                <div className="qadd">
                  <span className="plus">
                    <Icon name="plus" />
                  </span>
                  <input
                    className="qt"
                    id="qa-title"
                    placeholder="Add a task and assign it — press Enter"
                    value={qaTitle}
                    onChange={(e) => setQaTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        submitQuickAdd();
                      }
                    }}
                  />
                  <select id="qa-proj" value={qaProj} onChange={(e) => setQaProj(e.target.value)}>
                    {deptProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select id="qa-who" value={qaWho} onChange={(e) => setQaWho(e.target.value)}>
                    <option value="">Unassigned</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.profile!.id}>
                        {m.profile!.full_name || m.profile!.email}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn btn-primary sm qbtn"
                    id="qa-add"
                    onClick={submitQuickAdd}
                    disabled={quickAdd.isPending}
                  >
                    Add
                  </button>
                </div>
                <div className="tt-head">
                  <span>Task</span>
                  <span>Project</span>
                  <span>Assignee</span>
                  <span>Status</span>
                  <span>Due</span>
                </div>
                <div className="ttable" id="ttable">
                  {tasksLoading && (
                    <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                      Loading tasks…
                    </div>
                  )}
                  {!tasksLoading && rows.length === 0 && (
                    <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                      No tasks for this filter.
                    </div>
                  )}
                  {rows.map((t) => {
                    const proj = projById.get(t.project_id);
                    const over = t.status !== "done" && isOverdue(t.due_date);
                    const assignee = t.assignee_id ? profileById.get(t.assignee_id) : null;
                    const st = TASK_STATUS[t.status] ?? TASK_STATUS.todo;
                    return (
                      <div className="tt-row" key={t.id} data-key={t.key}>
                        <div className="tt-task">
                          <span className={`pri ${t.priority}`} title={t.priority}></span>
                          <div className="tx">
                            <div className="ti">{t.title}</div>
                            <div className="tk">{t.key}</div>
                          </div>
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <span className="ptag">
                            <span className="d" style={{ background: proj?.health ? "var(--indigo-500)" : "var(--slate-400)" }}></span>
                            {proj?.name ?? "—"}
                          </span>
                        </div>
                        <div>
                          <div className={`rdrop${openReassign === t.id ? " open" : ""}`}>
                            <button
                              className="r-trigger"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenReassign((cur) => (cur === t.id ? null : t.id));
                              }}
                            >
                              {assignee ? (
                                <span className="avatar xs" style={{ background: assignee.avatar_color }}>
                                  {initials(assignee.full_name, assignee.email)}
                                </span>
                              ) : (
                                <span className="avatar xs" style={{ background: "var(--slate-400)" }}>
                                  ?
                                </span>
                              )}
                              <span className="nm">
                                {assignee ? assignee.full_name || assignee.email : "Unassigned"}
                              </span>
                              <Icon name="chevron-down" className="chev" />
                            </button>
                            <div className="rmenu">
                              <div className="rhint">Reassign to</div>
                              {team.map((m) => {
                                const p = m.profile!;
                                return (
                                  <div
                                    key={m.id}
                                    className={`ropt${t.assignee_id === p.id ? " sel" : ""}`}
                                    onClick={() => {
                                      reassign.mutate({ taskId: t.id, assigneeId: p.id });
                                      setOpenReassign(null);
                                    }}
                                  >
                                    <span className="avatar sm" style={{ background: p.avatar_color }}>
                                      {initials(p.full_name, p.email)}
                                    </span>
                                    <span className="who2">
                                      <span className="nm">{p.full_name || p.email}</span>
                                      <span className="role">{m.dept_role}</span>
                                    </span>
                                    <Icon name="check" className="check" />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                        <div>
                          {t.locked ? (
                            <span className="blk-flag lockwrap2">
                              <span className="badge rej">
                                <Icon name="lock" size={12} />
                                Blocked
                              </span>
                              <span className="tip">Locked — waiting on a gate</span>
                            </span>
                          ) : (
                            <span className={`badge ${st.cls}`}>
                              <span className="d"></span>
                              {st.label}
                            </span>
                          )}
                        </div>
                        <div className={`tt-due${over ? " over" : ""}`}>
                          {t.due_date ? `${over ? "⚠ " : ""}${shortDate(t.due_date)}` : "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* right: needs attention */}
            <aside>
              <div className="panel">
                <div className="panel-head">
                  <div className="t">Needs attention</div>
                  <span className="n" id="na-count">
                    {attention.length}
                  </span>
                </div>
                <div id="attention">
                  {attention.length === 0 && (
                    <div style={{ padding: "16px", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                      Nothing needs attention right now.
                    </div>
                  )}
                  {attention.map((i, idx) => (
                    <div className="na-item" key={idx}>
                      <span className={`na-ic ${i.kind}`}>
                        <Icon name={i.ic} />
                      </span>
                      <div className="na-body">
                        <div className="na-t">{i.t}</div>
                        <div className="na-s">
                          <span className={`na-kind ${i.kind}`}>{KIND_LABEL[i.kind]}</span>
                          {i.s}
                        </div>
                      </div>
                      {i.kind === "approval" && (
                        <span className="na-act">
                          <button
                            className="btn btn-secondary sm"
                            onClick={() => router.push("/handoffs")}
                          >
                            Review
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  );
}
