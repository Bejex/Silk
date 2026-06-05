"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { useProject, useProfiles, useProjectTasks } from "@/hooks/queries";
import {
  buildTimeline,
  WEEKS_PER_MONTH,
  type Bar,
  type TimelineNode,
  type TimelineProfile,
} from "@/lib/timeline";
import "@/styles/screens/timeline.css";

/* Project Timeline (Gantt). Department workstreams are swimlanes, tasks are bars on
 * a month→week axis, the workstream lead floats over each summary bar, and task-level
 * hand-offs draw the connector lines. Read-only in v1 — bars reflect live
 * start_date→due_date and update via the query cache; the resize grips render but
 * aren't wired. Geometry flows from --week-w, so the zoom control rescales one var. */

// MUST match .scr-timeline --panel-w / --row-h in src/styles/screens/timeline.css —
// used to compute connector geometry inside .tl-body (panel = canvas x-origin).
const PANEL_W = 336;
const ROW_H = 42;
const ZOOMS = [
  { label: "Month", w: 34 },
  { label: "Week", w: 58 },
  { label: "Day", w: 92 },
];

/* right-angle elbow from (x0,y0) → (x1,y1), rounded corners, kept clear of both bars */
function elbow(x0: number, y0: number, x1: number, y1: number, r: number) {
  const dy = y1 >= y0 ? 1 : -1;
  const stub = 12;
  let xc =
    x1 - x0 < 2 * stub
      ? (x0 + x1) / 2
      : Math.min(Math.max(x0 + Math.max(stub, (x1 - x0) * 0.5), x0 + stub), x1 - stub);
  const rad = Math.max(0, Math.min(r, Math.abs(xc - x0), Math.abs(x1 - xc), Math.abs(y1 - y0) / 2));
  const d = `M ${x0} ${y0} L ${xc - rad} ${y0} Q ${xc} ${y0} ${xc} ${y0 + dy * rad} L ${xc} ${y1 - dy * rad} Q ${xc} ${y1} ${xc + rad} ${y1} L ${x1} ${y1}`;
  return { d, xc, my: (y0 + y1) / 2 };
}

export default function ProjectTimelinePage({ params }: { params: { key: string } }) {
  const { key } = params;
  const { data: projData, isLoading: projLoading } = useProject(key);
  const project = projData?.project ?? null;
  const projectId = project?.id ?? "";

  const { data: taskData, isLoading: tasksLoading } = useProjectTasks(projectId);
  const { data: profiles } = useProfiles();

  const vm = React.useMemo(
    () =>
      buildTimeline({
        project: project
          ? {
              id: project.id,
              name: (project as { name: string }).name,
              key: (project as { key: string }).key,
              start_date: (project as { start_date: string | null }).start_date,
              target_date: (project as { target_date: string | null }).target_date,
            }
          : null,
        nodes: (projData?.nodes ?? []) as unknown as TimelineNode[],
        tasks: taskData?.tasks ?? [],
        checklistByTask: taskData?.checklistByTask ?? {},
        handoffs: taskData?.handoffs ?? [],
        profiles: (profiles ?? []) as unknown as TimelineProfile[],
      }),
    [project, projData?.nodes, taskData, profiles],
  );

  const [weekW, setWeekW] = React.useState(58);
  const [collapsed, setCollapsed] = React.useState<Set<string>>(new Set());
  const [hidden, setHidden] = React.useState<Set<string>>(new Set());
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [hoverBar, setHoverBar] = React.useState<string | null>(null);
  const [hoverEdge, setHoverEdge] = React.useState<string | null>(null);
  const [isScrolled, setIsScrolled] = React.useState(false);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const filterRef = React.useRef<HTMLDivElement>(null);

  // close the dept filter on outside click
  React.useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filterOpen]);

  const loading = projLoading || (!!projectId && tasksLoading);

  const visibleLanes = vm.lanes.filter((l) => !hidden.has(l.id));
  const visibleTaskCount = visibleLanes.reduce((n, l) => n + l.count, 0);
  const filteredEmpty = !vm.empty && visibleTaskCount === 0;

  // visible-row layout → row index per rendered bar (for connector geometry)
  const barRow = new Map<string, { rowIndex: number; bar: Bar }>();
  {
    let i = 0;
    for (const lane of visibleLanes) {
      i++; // the group header row
      if (!collapsed.has(lane.id)) {
        for (const b of lane.tasks) {
          barRow.set(b.id, { rowIndex: i, bar: b });
          i++;
        }
      }
    }
  }

  const connectors = vm.connectors
    .map((c) => {
      const from = barRow.get(c.fromId);
      const to = barRow.get(c.toId);
      if (!from || !to) return null;
      const x0 = PANEL_W + from.bar.e * weekW;
      const y0 = from.rowIndex * ROW_H + ROW_H / 2;
      const x1 = PANEL_W + to.bar.s * weekW - 4;
      const y1 = to.rowIndex * ROW_H + ROW_H / 2;
      const g = elbow(x0, y0, x1, y1, 7);
      return { ...c, ...g, fromId: c.fromId, toId: c.toId };
    })
    .filter(Boolean) as ((typeof vm.connectors)[number] & { d: string; xc: number; my: number })[];

  const linkedBars = new Set<string>();
  if (hoverEdge) {
    const c = vm.connectors.find((x) => x.id === hoverEdge);
    if (c) {
      linkedBars.add(c.fromId);
      linkedBars.add(c.toId);
    }
  }

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  };

  const scrollToToday = () => {
    scrollRef.current?.scrollTo({ left: weekW * vm.range.todayWeeks - 160, behavior: "smooth" });
  };
  const nudge = (dir: number) => scrollRef.current?.scrollBy({ left: dir * weekW * 4, behavior: "smooth" });

  // ---- range label ("May – Jun 2026") ----
  const months = vm.range.months;
  const rangeLabel =
    months.length > 0
      ? `${months[0].label.slice(0, 3)} – ${months[months.length - 1].label.slice(0, 3)} ${new Date(vm.range.startMs).getFullYear()}`
      : "—";

  const filterLabel = hidden.size === 0 ? "All departments" : `${visibleLanes.length} department${visibleLanes.length === 1 ? "" : "s"}`;

  // ---------- toolbar ----------
  const toolbar = (
    <div className="tl-toolbar">
      <div className="seg" role="tablist" aria-label="Zoom">
        {ZOOMS.map((z) => (
          <button
            key={z.label}
            role="tab"
            aria-selected={weekW === z.w}
            className={weekW === z.w ? "active" : ""}
            onClick={() => setWeekW(z.w)}
          >
            {z.label}
          </button>
        ))}
      </div>

      <div className={`tl-filter${filterOpen ? " open" : ""}`} ref={filterRef}>
        <button className="tl-filter-trigger" onClick={() => setFilterOpen((v) => !v)}>
          <Icon name="filter" />
          {filterLabel}
          <Icon name="chevron-down" className="chev" size={14} />
        </button>
        {filterOpen && (
          <div className="tl-filter-menu">
            {vm.lanes.map((l) => {
              const on = !hidden.has(l.id);
              return (
                <div
                  key={l.id}
                  className={`tl-filter-opt${on ? " sel" : ""}`}
                  onClick={() => setHidden((s) => toggle(s, l.id))}
                >
                  <span className="cb">
                    <Icon name="check" />
                  </span>
                  <span className="dsw" style={{ background: l.color }} />
                  {l.name}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <span className="tl-spacer" />

      <span className="tl-range">
        <Icon name="calendar-range" />
        {rangeLabel}
      </span>
      <span className="tl-arrows">
        <button aria-label="Earlier" onClick={() => nudge(-1)}>
          <Icon name="chevron-left" />
        </button>
        <button aria-label="Later" onClick={() => nudge(1)}>
          <Icon name="chevron-right" />
        </button>
      </span>
      <button className="tl-today-btn" onClick={scrollToToday}>
        <Icon name="locate-fixed" />
        Today
      </button>
    </div>
  );

  // ---------- states: loading / no-data / filtered-empty ----------
  if (loading) {
    return (
      <div className="scr-timeline" style={cssVars(weekW, vm.range.weeks, vm.range.todayWeeks)}>
        {toolbar}
        <Skeleton />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="scr-timeline" style={cssVars(weekW, vm.range.weeks, vm.range.todayWeeks)}>
        <div className="tl-emptybody">
          <div className="empty">
            <span className="art">
              <Icon name="search-x" />
            </span>
            <div className="et">Project not found</div>
            <div className="es">This project doesn’t exist or you don’t have access to it.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scr-timeline" style={cssVars(weekW, vm.range.weeks, vm.range.todayWeeks)}>
      {toolbar}

      {vm.empty ? (
        <EmptyBody
          icon="calendar-range"
          title="Nothing scheduled yet"
          sub="Add start and due dates to tasks to see them on the timeline."
          action={
            firstBoardHref(projData?.nodes, key) ? (
              <a className="btn btn-primary sm" href={firstBoardHref(projData?.nodes, key)!}>
                <Icon name="columns-3" />
                Open the board
              </a>
            ) : null
          }
        />
      ) : filteredEmpty ? (
        <EmptyBody
          icon="filter-x"
          title="No workstreams match this filter"
          sub="Every department is hidden. Clear the filter to see the full timeline."
          action={
            <button className="btn btn-ghost sm" onClick={() => setHidden(new Set())}>
              <Icon name="filter-x" />
              Clear filter
            </button>
          }
        />
      ) : (
        <div
          className="tl-scroll"
          ref={scrollRef}
          onScroll={(e) => setIsScrolled((e.target as HTMLDivElement).scrollLeft > 0)}
        >
          <div className={`tl-board${isScrolled ? " is-scrolled" : ""}${hoverEdge ? " has-hover" : ""}`}>
            {/* axis */}
            <div className="tl-axisrow">
              <div className="tl-corner">
                <div className="ct">Workstreams</div>
                <div className="cs">
                  <b>{visibleLanes.length}</b> department{visibleLanes.length === 1 ? "" : "s"} · <b>{visibleTaskCount}</b> tasks
                </div>
              </div>
              <div className="tl-axis">
                <div className="tl-months">
                  {months.map((m, i) => (
                    <div className="tl-month" key={i} style={{ ["--span" as string]: m.span }}>
                      {m.label}
                      {m.year && <span className="yr">{m.year}</span>}
                    </div>
                  ))}
                </div>
                <div className="tl-weeks">
                  {months.flatMap((_, mi) =>
                    Array.from({ length: WEEKS_PER_MONTH }, (_, w) => (
                      <div className={`tl-week${w === 0 ? " mstart" : ""}`} key={`${mi}-${w}`}>
                        W{w + 1}
                      </div>
                    )),
                  )}
                </div>
                <div className="tl-tflag">
                  <span className="cap">
                    <Icon name="flag" size={9} />
                    TODAY
                  </span>
                </div>
              </div>
            </div>

            {/* body */}
            <div className="tl-body">
              {visibleLanes.map((lane) => {
                const isCollapsed = collapsed.has(lane.id);
                return (
                  <React.Fragment key={lane.id}>
                    <div className="tl-row tl-grp">
                      <div
                        className="tl-rowhead tl-grphead"
                        onClick={() => setCollapsed((s) => toggle(s, lane.id))}
                      >
                        <button className="tl-chev" aria-label={isCollapsed ? "Expand" : "Collapse"}>
                          <Icon name={isCollapsed ? "chevron-right" : "chevron-down"} />
                        </button>
                        <span className="dept">
                          <span className="sw" style={{ background: lane.color }} />
                          {lane.name}
                        </span>
                        {lane.lead && (
                          <span className="tl-grplead">
                            <span className="avatar xs" style={{ background: lane.lead.color }}>
                              {lane.lead.initials}
                            </span>
                            <span className="nm">{lane.lead.name}</span>
                          </span>
                        )}
                        <span className="tl-grpcount">{lane.count}</span>
                      </div>
                      <div className="tl-rowcanvas">
                        <div className="tl-today" />
                        {lane.summary && (
                          <div
                            className="tl-summary"
                            style={{ ["--s" as string]: lane.summary.s, ["--e" as string]: lane.summary.e, ["--bar-c" as string]: lane.color }}
                          >
                            {lane.lead && (
                              <span className="lead">
                                <span className="avatar xs" style={{ background: lane.lead.color }}>
                                  {lane.lead.initials}
                                </span>
                                <span className="nm">{lane.lead.name}</span> · lead
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {!isCollapsed &&
                      lane.tasks.map((b) => (
                        <div className="tl-row" key={b.id}>
                          <div className={`tl-rowhead tl-task${b.isSub ? " is-sub" : ""}`}>
                            {b.isSub && <span className="tl-elbow" />}
                            <span className="tl-thandle" style={{ ["--bar-c" as string]: lane.color }} />
                            <span className="tl-ttitle">{b.title}</span>
                            <span className="tl-tmeta">
                              <span className={`badge ${b.badgeCls}`}>
                                <span className="d" />
                                {b.badgeLabel}
                              </span>
                              {b.assignee && (
                                <span className="avatar xs" style={{ background: b.assignee.color }}>
                                  {b.assignee.initials}
                                </span>
                              )}
                              {b.ck && (
                                <span className="tl-tck">
                                  <Icon name="square-check-big" />
                                  {b.ck}
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="tl-rowcanvas">
                            <div className="tl-today" />
                            <TaskBar
                              bar={b}
                              laneColor={lane.color}
                              rowIndex={barRow.get(b.id)?.rowIndex ?? b.rowIndex}
                              linked={linkedBars.has(b.id)}
                              hovered={hoverBar === b.id}
                              onHover={setHoverBar}
                            />
                          </div>
                        </div>
                      ))}
                  </React.Fragment>
                );
              })}

              {/* connector edges + gates overlay */}
              {connectors.length > 0 && (
                <>
                  <svg className="tl-edges">
                    <defs>
                      {(["default", "wait", "rej"] as const).map((k) => (
                        <marker
                          key={k}
                          id={`tl-arr-${k}`}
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
                    {connectors.map((c) => (
                      <path
                        key={c.id}
                        className={`tl-edge ${c.cls}${hoverEdge === c.id ? " hl" : ""}`}
                        d={c.d}
                        markerEnd={`url(#tl-arr-${c.cls})`}
                        onMouseEnter={() => setHoverEdge(c.id)}
                        onMouseLeave={() => setHoverEdge(null)}
                      />
                    ))}
                  </svg>
                  <div className="tl-gates">
                    {connectors
                      .filter((c) => c.cls !== "default")
                      .map((c) => (
                        <span
                          key={c.id}
                          className={`tl-gate ${c.cls}${hoverEdge === c.id ? " hl" : ""}`}
                          style={{ left: c.xc, top: c.my }}
                        >
                          <Icon name={c.cls === "rej" ? "flag" : "shield-alert"} />
                        </span>
                      ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const EDGE_COLOR: Record<string, string> = {
  default: "var(--fg-soft)",
  wait: "var(--st-wait-dot)",
  rej: "var(--st-rej-dot)",
};

function cssVars(weekW: number, weeks: number, today: number): React.CSSProperties {
  return {
    ["--week-w" as string]: `${weekW}px`,
    ["--weeks" as string]: weeks,
    ["--today" as string]: today,
  } as React.CSSProperties;
}

function firstBoardHref(nodes: unknown[] | undefined, key: string): string | null {
  const n = (nodes ?? []).find(
    (x) => !(x as { is_milestone: boolean }).is_milestone && (x as { department_id: string | null }).department_id,
  );
  return n ? `/projects/${key}/board/${(n as { id: string }).id}` : null;
}

/* ---------------- a single task bar (+ hover tooltip) ---------------- */
function TaskBar({
  bar,
  laneColor,
  rowIndex,
  linked,
  hovered,
  onHover,
}: {
  bar: Bar;
  laneColor: string;
  rowIndex: number; // current VISIBLE row index (collapse-aware), for tooltip flip
  linked: boolean;
  hovered: boolean;
  onHover: (id: string | null) => void;
}) {
  const cls = [
    "tl-bar",
    bar.statusClass,
    bar.overdue ? "is-overdue" : "",
    bar.narrow ? "is-narrow" : "",
    linked ? "is-linked" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div
        className={cls}
        style={{ ["--s" as string]: bar.s, ["--e" as string]: bar.e, ["--bar-c" as string]: laneColor }}
        tabIndex={bar.locked ? undefined : 0}
        onMouseEnter={() => onHover(bar.id)}
        onMouseLeave={() => onHover(null)}
      >
        <span className="grip l" />
        {bar.locked && (
          <>
            <span className="hatch" />
            <span className="lockic">
              <Icon name="lock" />
            </span>
          </>
        )}
        <span className="bt">{bar.title}</span>
        {bar.done && (
          <span className="bcheck">
            <Icon name="check" />
          </span>
        )}
        {bar.overdue && (
          <span className="due-flag">
            <Icon name="alert-triangle" />
          </span>
        )}
        {bar.assignee && (
          <span className="avatar xs tl-av" style={{ background: bar.assignee.color }}>
            {bar.assignee.initials}
          </span>
        )}
        <span className="grip r" />
      </div>

      {bar.narrow && (
        <div className="tl-floatlabel" style={{ left: `calc(var(--week-w) * ${bar.e} + 10px)` }}>
          {bar.title}
          {bar.assignee && (
            <span className="avatar xs" style={{ background: bar.assignee.color }}>
              {bar.assignee.initials}
            </span>
          )}
        </div>
      )}

      {hovered && (
        <div
          className="tl-tip"
          style={
            {
              ["--tipx" as string]: `calc(var(--week-w) * ${bar.s})`,
              ["--tipy" as string]: rowIndex < 2 ? "30px" : "-98px",
            } as React.CSSProperties
          }
        >
          <div className="tt">{bar.title}</div>
          <div className="tr">
            <Icon name="calendar" />
            {bar.startLabel} <span className="arw">→</span> {bar.dueLabel}
            <span className="dur">{bar.durLabel}</span>
          </div>
          <div className="tr">
            {bar.assignee && (
              <span className="avatar xs" style={{ background: bar.assignee.color }}>
                {bar.assignee.initials}
              </span>
            )}
            <span className="nm">{bar.assignee?.name ?? "Unassigned"}</span>
            <span className={`badge ${bar.badgeCls}`}>
              <span className="d" />
              {bar.badgeLabel}
            </span>
          </div>
          <div className="tdiv" />
          <div>
            <div className="prow">
              <span className="lab">% complete</span>
              <span className="pct">{bar.pctLabel}</span>
            </div>
            <div className="track">
              <div className="fill" style={{ width: `${Math.round(bar.p * 100)}%` }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- empty body (shares the .empty component) ---------------- */
function EmptyBody({
  icon,
  title,
  sub,
  action,
}: {
  icon: string;
  title: string;
  sub: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="tl-emptybody">
      <div className="grid-bg">
        <div className="gp" />
        <div className="gc" />
      </div>
      <div className="empty">
        <span className="art">
          <Icon name={icon} />
        </span>
        <div className="et">{title}</div>
        <div className="es">{sub}</div>
        {action && <div className="ea">{action}</div>}
      </div>
    </div>
  );
}

/* ---------------- loading skeleton ---------------- */
function Skeleton() {
  const groups = [3, 2, 4];
  return (
    <div className="tl-scroll">
      <div className="tl-board">
        <div className="tl-axisrow">
          <div className="tl-corner">
            <span className="sk sk-name" style={{ width: 90 }} />
            <span className="sk sk-name" style={{ width: 130, marginTop: 6, height: 8 }} />
          </div>
          <div className="tl-axis">
            <div className="tl-months">
              {[0, 1, 2, 3].map((i) => (
                <div className="tl-month" key={i}>
                  <span className="sk sk-name" style={{ width: 54 }} />
                </div>
              ))}
            </div>
            <div className="tl-weeks">
              {Array.from({ length: 16 }, (_, i) => (
                <div className="tl-week" key={i} />
              ))}
            </div>
          </div>
        </div>
        <div className="tl-body">
          {groups.map((rows, gi) => (
            <React.Fragment key={gi}>
              <div className="tl-row tl-grp">
                <div className="tl-rowhead tl-grphead">
                  <span className="sk sk-chev" />
                  <span className="sk sk-dept" />
                  <span className="sk sk-name" style={{ width: 108 }} />
                  <span className="sk sk-av" />
                  <span className="sk sk-count" />
                </div>
                <div className="tl-rowcanvas">
                  <div className="tl-sksummary" style={{ ["--s" as string]: gi * 2, ["--e" as string]: gi * 2 + 4 } as React.CSSProperties} />
                </div>
              </div>
              {Array.from({ length: rows }, (_, ri) => (
                <div className="tl-row" key={ri}>
                  <div className="tl-rowhead tl-task">
                    <span className="sk sk-handle" />
                    <span className="sk sk-title" style={{ width: 116 }} />
                    <span className="tl-tmeta">
                      <span className="sk sk-badge" />
                      <span className="sk sk-av" />
                    </span>
                  </div>
                  <div className="tl-rowcanvas">
                    <div
                      className="tl-skbar"
                      style={{ ["--s" as string]: gi + ri, ["--e" as string]: gi + ri + 2 } as React.CSSProperties}
                    />
                  </div>
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
