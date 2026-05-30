"use client";

import * as React from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useProject, useWorkstreamTasks, useProfiles } from "@/hooks/queries";
import { HEALTH, WS_STATUS, shortDate, initials } from "@/lib/format";
import { workstreamStatusFromDb } from "@/lib/enums";
import "@/styles/screens/flowview.css";

/* ---- geometry constants (computed layout — no hardcoded prototype coords) ---- */
const NW = 212; // node width
const NH = 138; // node height
const MW = 150; // milestone width
const MH = 104; // milestone height
const X0 = 32; // left margin
const COL = 290; // horizontal stride per stage
const STEP = 150; // vertical stride between stacked (parallel) nodes
const CY = 144 + NH / 2; // vertical center line of a single-node stage

type ProjectData = NonNullable<ReturnType<typeof useProject>["data"]>;
type FlowNode = ProjectData["nodes"][number];

type Placed = {
  node: FlowNode;
  x: number;
  y: number;
  w: number;
  h: number;
};

/* status code (ns/wait/prog/done/blocked) used by the .b-/.f- bar+fill classes */
function statusCode(status: string): string {
  return workstreamStatusFromDb[status] ?? "ns";
}

/* edge color key -> token (mirrors prototype EDGE_COLOR) */
const EDGE_COLOR: Record<string, string> = {
  handoff: "var(--slate-400)",
  awaiting: "var(--st-wait-dot)",
  approved: "var(--st-done-dot)",
  rejected: "var(--st-rej-dot)",
  blocked: "var(--slate-400)",
};

export default function ProjectFlowPage({ params }: { params: { key: string } }) {
  const { key } = params;
  const { data, isLoading } = useProject(key);
  const [openId, setOpenId] = React.useState<string | null>(null);

  // Escape closes the slide-over.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const project = data?.project ?? null;
  const nodes = (data?.nodes ?? []) as FlowNode[];
  const edges = data?.edges ?? [];

  /* ---- place nodes from layout fields ---- */
  const { placed, byId, canvasW, canvasH, lanes } = React.useMemo(() => {
    // group by stage_index; within a stage stack vertically (parallel groups)
    const stages = new Map<number, FlowNode[]>();
    nodes.forEach((n) => {
      const s = (n as { stage_index: number }).stage_index ?? 0;
      if (!stages.has(s)) stages.set(s, []);
      stages.get(s)!.push(n);
    });
    const placed: Placed[] = [];
    const byId = new Map<string, Placed>();
    const lanes: { left: number; top: number; width: number; height: number }[] = [];

    [...stages.keys()]
      .sort((a, b) => a - b)
      .forEach((stage) => {
        const group = stages.get(stage)!.sort((a, b) => {
          const pa = (a as { parallel_group: number | null }).parallel_group ?? 0;
          const pb = (b as { parallel_group: number | null }).parallel_group ?? 0;
          if (pa !== pb) return pa - pb;
          return (a as { id: string }).id.localeCompare((b as { id: string }).id);
        });
        const x = X0 + stage * COL;
        const n = group.length;
        group.forEach((node, i) => {
          const w = (node as { is_milestone: boolean }).is_milestone ? MW : NW;
          const h = (node as { is_milestone: boolean }).is_milestone ? MH : NH;
          // center the whole stack of n nodes around CY, spacing STEP
          const yCenter = CY - ((n - 1) * STEP) / 2 + i * STEP;
          const p: Placed = { node, x, y: Math.round(yCenter - h / 2), w, h };
          placed.push(p);
          byId.set((node as { id: string }).id, p);
        });
        // draw a parallel lane behind any stage with more than one node
        if (n > 1) {
          const ys = group.map((node, i) => {
            const h = (node as { is_milestone: boolean }).is_milestone ? MH : NH;
            const yc = CY - ((n - 1) * STEP) / 2 + i * STEP;
            return { top: yc - h / 2, bottom: yc + h / 2 };
          });
          const top = Math.min(...ys.map((v) => v.top)) - 22;
          const bottom = Math.max(...ys.map((v) => v.bottom)) + 22;
          lanes.push({ left: x - 22, top, width: NW + 44, height: bottom - top });
        }
      });

    const maxRight = placed.reduce((m, p) => Math.max(m, p.x + p.w), 0);
    const maxBottom = placed.reduce((m, p) => Math.max(m, p.y + p.h), 0);
    const canvasW = Math.max(maxRight + X0, 800);
    const canvasH = Math.max(maxBottom + 32, 448);
    return { placed, byId, canvasW, canvasH, lanes };
  }, [nodes]);

  /* ---- resolve edges to drawable paths + labels ---- */
  const drawn = React.useMemo(() => {
    return edges
      .map((e) => {
        const a = byId.get((e as { from_pd_id: string }).from_pd_id);
        const b = byId.get((e as { to_pd_id: string }).to_pd_id);
        if (!a || !b) return null;
        const ax = a.x + a.w;
        const ay = a.y + a.h / 2;
        const bx = b.x;
        const by = b.y + b.h / 2;
        const dx = bx - ax;
        const d = `M ${ax} ${ay} C ${ax + dx * 0.5} ${ay}, ${bx - dx * 0.5} ${by}, ${bx - 2} ${by}`;
        const kind = (e as { kind: string }).kind;
        const targetStatus = (b.node as { status: string }).status;
        const targetBlocked = targetStatus === "blocked";

        let colorKey: string;
        let cls = "";
        let label = "";
        let licon = "";
        let glow = false;
        let dashed = false;

        if (targetBlocked) {
          // dashed if target blocked (overrides kind)
          colorKey = "blocked";
          dashed = true;
          cls = "locked";
          label = "Locked";
          licon = "lock";
        } else if (kind === "approval") {
          glow = true;
          if (targetStatus === "done") {
            colorKey = "approved";
            cls = "approval approved";
            label = "Approved";
            licon = "shield-check";
          } else {
            colorKey = "awaiting";
            cls = "approval awaiting";
            label = "Awaiting approval";
            licon = "shield-alert";
          }
        } else {
          colorKey = "handoff";
          cls = "handoff";
          label = "Hand-off";
          licon = "arrow-right";
        }

        const col = EDGE_COLOR[colorKey];
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        return { id: (e as { id: string }).id, d, col, colorKey, cls, label, licon, glow, dashed, mx, my };
      })
      .filter(Boolean) as {
      id: string;
      d: string;
      col: string;
      colorKey: string;
      cls: string;
      label: string;
      licon: string;
      glow: boolean;
      dashed: boolean;
      mx: number;
      my: number;
    }[];
  }, [edges, byId]);

  // a single "bottleneck" node = the first one awaiting (the gate holding things up)
  const bottleneckId = React.useMemo(() => {
    const bn = nodes.find((n) => (n as { status: string }).status === "waiting");
    return bn ? (bn as { id: string }).id : null;
  }, [nodes]);

  const health = project ? HEALTH[(project as { health: string }).health] ?? { key: "a", label: "—" } : null;
  const progress = project ? (project as { progress?: number }).progress ?? 0 : 0;
  const openNode = openId ? byId.get(openId)?.node ?? null : null;

  const firstDeptId = nodes.find(
    (n) => !(n as { is_milestone: boolean }).is_milestone && (n as { department_id: string | null }).department_id,
  )?.id;

  return (
    <>
      {/* topbar */}
      <header className="topbar">
        <div className="crumbs" style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "var(--t-sm)" }}>
          <Link href="/" style={{ color: "var(--fg-muted)" }}>
            Portfolio
          </Link>
          <span style={{ color: "var(--fg-soft)" }}>/</span>
          <span style={{ color: "var(--fg)", fontWeight: "var(--w-semibold)" }}>
            {project ? (project as { name: string }).name : isLoading ? "Loading…" : key}
          </span>
        </div>
        <div className="spacer" />
        <div className="search" style={{ width: 240 }}>
          <Icon name="search" />
          Search this project<span className="k">⌘K</span>
        </div>
        <button className="icon-btn" data-toggle-theme aria-label="Toggle theme">
          <Icon name="moon-star" />
        </button>
        <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>
          DK
        </span>
      </header>

      <div className="scr-flow">
        {/* project sub-header */}
        <div className="proj-sub">
          <div className="ps-top">
            <span className={`ps-hdot ${health?.key ?? "a"}`} />
            <span className="ps-name">{project ? (project as { name: string }).name : isLoading ? "…" : key}</span>
            <span className="ps-key">{project ? (project as { key: string }).key : key}</span>
            <div className="ps-metrics">
              <div className="ps-metric">
                <span className="k">Health</span>
                <span
                  className={`v ${health?.key === "g" ? "green" : health?.key === "r" ? "red" : "amber"}`}
                >
                  {health?.label ?? "—"}
                </span>
              </div>
              <div className="ps-metric ps-prog">
                <span className="k">Progress</span>
                <span className="v">
                  {progress}%
                  <span className="track">
                    <span className="fill" style={{ width: `${progress}%` }} />
                  </span>
                </span>
              </div>
              <div className="ps-metric">
                <span className="k">Target</span>
                <span className="v">{shortDate(project ? (project as { target_date: string | null }).target_date : null)}</span>
              </div>
              <div className="ps-actions">
                <button className="btn btn-secondary">
                  <Icon name="share-2" />
                  Share
                </button>
                <button className="btn btn-primary">
                  <Icon name="plus" />
                  New task
                </button>
              </div>
            </div>
          </div>
          <div className="proj-tabs">
            <div className="ptab active">
              <Icon name="git-branch" />
              Flow
            </div>
            {firstDeptId ? (
              <Link className="ptab" href={`/projects/${key}/board/${firstDeptId}`} style={{ textDecoration: "none" }}>
                <Icon name="columns-3" />
                Board
              </Link>
            ) : (
              <div className="ptab">
                <Icon name="columns-3" />
                Board
              </div>
            )}
            <Link className="ptab" href="/handoffs" style={{ textDecoration: "none" }}>
              <Icon name="arrow-right-left" />
              Hand-offs
            </Link>
            <div className="ptab">
              <Icon name="history" />
              Activity
            </div>
          </div>
        </div>

        {/* flow canvas */}
        <div className="canvas-scroll">
          <div className="flow-canvas" style={{ width: canvasW, height: canvasH }}>
            {/* parallel lanes */}
            {lanes.map((l, i) => (
              <div
                key={`lane-${i}`}
                className="lane"
                style={{ left: l.left, top: l.top, width: l.width, height: l.height }}
              >
                <span className="lane-lab">Parallel · both gates required</span>
              </div>
            ))}

            {/* edges */}
            <svg
              className="flow-edges"
              viewBox={`0 0 ${canvasW} ${canvasH}`}
              width={canvasW}
              height={canvasH}
            >
              <defs>
                {Object.keys(EDGE_COLOR).map((k) => (
                  <marker
                    key={k}
                    id={`arr-${k}`}
                    markerWidth="9"
                    markerHeight="8"
                    refX="7.5"
                    refY="3"
                    orient="auto"
                    markerUnits="userSpaceOnUse"
                  >
                    <path d="M0,0 L8,3 L0,6 Z" style={{ fill: EDGE_COLOR[k] }} />
                  </marker>
                ))}
              </defs>
              {drawn.map((e) => (
                <path
                  key={e.id}
                  d={e.d}
                  className={e.glow ? "glow" : ""}
                  style={{
                    stroke: e.col,
                    strokeWidth: 2,
                    color: e.col,
                    ...(e.dashed ? { strokeDasharray: "6 5" } : {}),
                  }}
                  markerEnd={`url(#arr-${e.colorKey})`}
                />
              ))}
            </svg>

            {/* edge labels */}
            {drawn
              .filter((e) => e.label)
              .map((e) => (
                <div key={`lab-${e.id}`} className={`elab ${e.cls}`} style={{ left: e.mx, top: e.my }}>
                  <Icon name={e.licon} />
                  {e.label}
                </div>
              ))}

            {/* nodes */}
            {placed.map((p) => (
              <NodeCard
                key={(p.node as { id: string }).id}
                placed={p}
                bottleneck={(p.node as { id: string }).id === bottleneckId}
                onOpen={() => setOpenId((p.node as { id: string }).id)}
              />
            ))}

            {/* bottleneck tag on the awaiting node */}
            {bottleneckId &&
              byId.get(bottleneckId) &&
              (() => {
                const p = byId.get(bottleneckId)!;
                return (
                  <span className="bottleneck-tag" style={{ left: p.x + p.w / 2, top: p.y }}>
                    <Icon name="alert-triangle" />
                    Bottleneck
                  </span>
                );
              })()}

            {isLoading && (
              <div style={{ position: "absolute", left: 32, top: 32, color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                Loading flow…
              </div>
            )}
            {!isLoading && placed.length === 0 && (
              <div style={{ position: "absolute", left: 32, top: 32, color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                No workstreams in this project yet.
              </div>
            )}
          </div>
        </div>

        {/* legend */}
        <div className="flow-legend">
          <span className="lg">
            <span className="ln h" />
            Hand-off
          </span>
          <span className="lg">
            <span className="ln a" />
            Approval · awaiting
          </span>
          <span className="lg">
            <span className="ln g" />
            Approval · approved
          </span>
          <span className="lg">
            <span className="ln h dash" />
            Locked / not yet flowing
          </span>
          <span className="lg" style={{ marginLeft: "auto", color: "var(--fg-soft)" }}>
            <Icon name="mouse-pointer-click" size={13} style={{ verticalAlign: -2 }} /> Click a workstream to open its board
          </span>
        </div>
      </div>

      {/* workstream board slide-over */}
      <div className="scr-flow">
        <div className={`so-scrim${openId ? " open" : ""}`} onClick={() => setOpenId(null)} />
        <aside className={`so${openId ? " open" : ""}`}>
          {openNode && <SlideOver node={openNode} onClose={() => setOpenId(null)} />}
        </aside>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ *
 * Node card (workstream or milestone)
 * ------------------------------------------------------------------ */
function NodeCard({ placed, bottleneck, onOpen }: { placed: Placed; bottleneck: boolean; onOpen: () => void }) {
  const node = placed.node as {
    id: string;
    status: string;
    is_milestone: boolean;
    milestone_label: string | null;
    milestone_date: string | null;
    progress?: number;
    open?: number;
    department: { name: string; color: string; icon: string } | null;
  };
  const baseStyle: React.CSSProperties = {
    left: placed.x,
    top: placed.y,
    width: placed.w,
    height: placed.h,
  };

  if (node.is_milestone) {
    return (
      <div className="wnode milestone" style={baseStyle}>
        <span className="ms-ico">
          <Icon name="rocket" />
        </span>
        <div>
          <div className="wname">{node.milestone_label || "Go-live"}</div>
          <div className="ms-date">{node.milestone_date ? `Target ${shortDate(node.milestone_date)}` : "Target —"}</div>
        </div>
      </div>
    );
  }

  const code = statusCode(node.status);
  const isBlocked = node.status === "blocked";
  const progress = node.progress ?? 0;
  const open = node.open ?? 0;
  const badge = WS_STATUS[node.status] ?? { cls: "ns", label: "Not started" };

  const foot = isBlocked ? (
    <span className="wtasks">
      <Icon name="lock" />
      Locked
    </span>
  ) : node.status === "done" ? (
    <span className="wtasks">
      <Icon name="check-check" />
      Complete
    </span>
  ) : (
    <span className="wtasks">
      <Icon name="list-checks" />
      {open} open
    </span>
  );

  return (
    <div
      className={`wnode ${bottleneck ? "bottleneck" : ""} ${isBlocked ? "is-blocked" : ""}`}
      style={baseStyle}
      onClick={onOpen}
    >
      <div className={`wbar b-${code}`} />
      <div className="wpad">
        <div className="whead">
          <span className="wtile" style={{ background: node.department?.color ?? "var(--slate-500)" }}>
            <Icon name={node.department?.icon ?? "box"} />
          </span>
          <div className="wtt">
            <div className="wname">{node.department?.name ?? "Workstream"}</div>
            <div className="wsub">Workstream</div>
          </div>
          {isBlocked && (
            <span className="wlock">
              <Icon name="lock" />
            </span>
          )}
        </div>
        <div className="wprog">
          <div className="wp-row">
            <span className="lab">Progress</span>
            <span className="pct">{progress}%</span>
          </div>
          <div className="wp-track">
            <div className={`wp-fill f-${code}`} style={{ width: `${Math.max(progress, 3)}%` }} />
          </div>
        </div>
        <div className="wfoot">
          <NodeBadge status={node.status} />
          {foot}
        </div>
      </div>
    </div>
  );
}

function NodeBadge({ status }: { status: string }) {
  const b = WS_STATUS[status] ?? { cls: "ns", label: "Not started" };
  if (status === "blocked") {
    return (
      <span className={`badge ${b.cls}`}>
        <Icon name="lock" />
        {b.label}
      </span>
    );
  }
  return (
    <span className={`badge ${b.cls}`}>
      <span className="d" style={status === "not_started" ? { background: "var(--slate-400)" } : undefined} />
      {b.label}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * Slide-over body — mini kanban or locked message
 * ------------------------------------------------------------------ */
const COLN: Record<string, string> = { doing: "In progress", todo: "To do", review: "In review", done: "Done" };
const COL_ORDER = ["doing", "todo", "review", "done"];

function SlideOver(props: {
  node: {
    id: string;
    status: string;
    progress?: number;
    open?: number;
    department: { name: string; color: string; icon: string } | null;
  };
  onClose: () => void;
}) {
  const { node, onClose } = props;
  const { data: tasks, isLoading } = useWorkstreamTasks(node.id);
  const { data: profiles } = useProfiles();
  const isBlocked = node.status === "blocked";

  const profileById = React.useMemo(() => {
    const m = new Map<string, { full_name: string | null; email: string | null; avatar_color: string | null }>();
    (profiles ?? []).forEach((p) =>
      m.set(
        (p as { id: string }).id,
        p as { full_name: string | null; email: string | null; avatar_color: string | null },
      ),
    );
    return m;
  }, [profiles]);

  const byCol = React.useMemo(() => {
    const m: Record<string, { key: string; title: string; assignee_id: string | null; priority: string }[]> = {};
    (tasks ?? []).forEach((t) => {
      const s = (t as { status: string }).status;
      (m[s] = m[s] || []).push(
        t as { key: string; title: string; assignee_id: string | null; priority: string },
      );
    });
    return m;
  }, [tasks]);

  return (
    <>
      <div className="so-head">
        <div className="so-h1">
          <span className="wtile" style={{ background: node.department?.color ?? "var(--slate-500)" }}>
            <Icon name={node.department?.icon ?? "box"} />
          </span>
          <span className="nm">{node.department?.name ?? "Workstream"}</span>
          <button className="close" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="so-meta">
          <NodeBadge status={node.status} />
          <span className="muted" style={{ fontSize: "var(--t-sm)" }}>
            {node.progress ?? 0}% complete · {node.open ?? 0} open
          </span>
        </div>
      </div>
      <div className="so-body">
        {isBlocked ? (
          <div className="so-locked">
            <span className="art">
              <Icon name="lock" />
            </span>
            <div className="lt">Workstream locked</div>
            <div className="ls">
              This workstream can&apos;t start until its upstream approval gate clears. It&apos;s the current bottleneck
              holding up go-live.
            </div>
          </div>
        ) : isLoading ? (
          <div className="so-locked">
            <div className="ls">Loading tasks…</div>
          </div>
        ) : (tasks ?? []).length === 0 ? (
          <div className="so-locked">
            <div className="ls">No tasks yet in this workstream.</div>
          </div>
        ) : (
          COL_ORDER.filter((c) => byCol[c] && byCol[c].length).map((c) => (
            <div className="bcol" key={c}>
              <div className="bcol-h">
                {COLN[c]} <span className="n">{byCol[c].length}</span>
              </div>
              {byCol[c].map((t) => (
                <TaskRow key={t.key} task={t} profileById={profileById} />
              ))}
            </div>
          ))
        )}
      </div>
    </>
  );
}

type ProfileLite = { full_name: string | null; email: string | null; avatar_color: string | null };

function TaskRow({
  task,
  profileById,
}: {
  task: { key: string; title: string; assignee_id: string | null; priority: string };
  profileById: Map<string, ProfileLite>;
}) {
  const profile = task.assignee_id ? profileById.get(task.assignee_id) ?? null : null;
  return (
    <div className="btask">
      <div className="bt-top">
        <span className={`pri ${task.priority}`} />
        <span className="bt-key">{task.key}</span>
      </div>
      <div className="bt-ttl">{task.title}</div>
      <div className="bt-foot">
        {profile ? (
          <>
            <span className="avatar xs" style={{ background: profile.avatar_color ?? "var(--slate-500)" }}>
              {initials(profile.full_name, profile.email)}
            </span>
            <span className="muted" style={{ fontSize: "var(--t-xs)" }}>
              {profile.full_name ?? profile.email}
            </span>
          </>
        ) : (
          <span className="muted" style={{ fontSize: "var(--t-xs)" }}>
            Unassigned
          </span>
        )}
      </div>
    </div>
  );
}
