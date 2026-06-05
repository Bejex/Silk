"use client";

import "@/styles/screens/flowview.css";
import "@/styles/screens/activity.css";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useProject, useProjectActivity } from "@/hooks/queries";
import { initials, relativeTime, TASK_STATUS } from "@/lib/format";

type ActivityVM = ReturnType<typeof useProjectActivity>["data"] extends (infer T)[] | undefined
  ? T
  : never;

/* ------------------------------------------------------------------ */
/* event-type → icon + .act-ic variant. Mirrors the design's mapping.  */
/* Multiple raw activity.type values fold into a few visual buckets.   */
/* lucide-react in this repo exposes the renamed circle icons (CirclePlus /
   CircleCheck / CircleX) — the kebab names below map to those and render the
   same glyphs the design's plus-circle / check-circle / x-circle specify. */
const ICON_BY_TYPE: Record<string, { name: string; cls: string }> = {
  created: { name: "circle-plus", cls: "accent" },
  task_created: { name: "circle-plus", cls: "accent" },
  assigned: { name: "user-plus", cls: "" },
  reassigned: { name: "refresh-cw", cls: "accent" },
  status_changed: { name: "refresh-cw", cls: "accent" },
  approved: { name: "circle-check", cls: "done" },
  rejected: { name: "circle-x", cls: "rej" },
  changes_requested: { name: "refresh-cw", cls: "accent" },
  commented: { name: "message-square", cls: "" },
};
const iconFor = (type: string) => ICON_BY_TYPE[type] ?? { name: "circle", cls: "" };

/* coarse filter category for the "All events" dropdown */
const CATEGORY_BY_TYPE: Record<string, string> = {
  created: "Assignments",
  task_created: "Assignments",
  assigned: "Assignments",
  reassigned: "Assignments",
  status_changed: "Status",
  approved: "Gates",
  rejected: "Gates",
  changes_requested: "Gates",
  commented: "Comments",
};
const EVENT_CATEGORIES: { val: string; label: string; icon: string }[] = [
  { val: "Assignments", label: "Assignment", icon: "user-plus" },
  { val: "Status", label: "Status change", icon: "refresh-cw" },
  { val: "Gates", label: "Gate decision", icon: "circle-check" },
  { val: "Comments", label: "Comment", icon: "message-square" },
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const personName = (
  p: { full_name: string | null; email: string } | null,
  fallback?: string | null,
) => p?.full_name || p?.email || (fallback && !UUID_RE.test(fallback) ? fallback : null) || "someone";

/* day grouping label: Today / Yesterday / Weekday, Mon D */
function dayKey(iso: string) {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function dayLabel(key: number) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - key) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return new Date(key).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

/* ------------------------------------------------------------------ */
/* the human sentence for one activity row                             */
function Sentence({ row }: { row: ActivityVM }) {
  const payload = (row.payload ?? {}) as { to?: unknown; from?: unknown; handoff?: unknown; title?: unknown };
  const taskKey = row.task?.key ?? null;
  const taskTitle = row.task?.title ?? null;

  const taskLink = (withTitle = false) =>
    taskKey ? (
      <Link className="act-link mono" href={`/tasks/${taskKey}`}>
        {withTitle && taskTitle ? `${taskKey} · ${taskTitle}` : taskKey}
      </Link>
    ) : (
      <span>this task</span>
    );

  const toName = personName(row.toProfile, typeof payload.to === "string" ? payload.to : null);
  const fromName = personName(row.fromProfile, typeof payload.from === "string" ? payload.from : null);
  const gateTitle = typeof payload.handoff === "string" ? payload.handoff : "a";

  switch (row.type) {
    case "created":
    case "task_created":
      return (
        <>
          created {taskLink(true)}
        </>
      );
    case "assigned":
      return (
        <>
          assigned {taskLink()} to <b>{toName}</b>
        </>
      );
    case "reassigned":
      return (
        <>
          reassigned {taskLink()}
          {row.fromProfile ? (
            <>
              {" "}
              from <b>{fromName}</b>
            </>
          ) : null}{" "}
          to <b>{toName}</b>
        </>
      );
    case "status_changed": {
      const to = typeof payload.to === "string" ? TASK_STATUS[payload.to]?.label ?? payload.to : "a new status";
      return (
        <>
          moved {taskLink()} to <b>{to}</b>
        </>
      );
    }
    case "approved":
      return (
        <>
          approved the <b>{gateTitle}</b> gate
        </>
      );
    case "rejected":
      return (
        <>
          rejected the <b>{gateTitle}</b> gate
        </>
      );
    case "changes_requested":
      return (
        <>
          requested changes on the <b>{gateTitle}</b> gate
        </>
      );
    case "commented":
      return <>commented on {taskLink()}</>;
    default:
      return <>updated {taskLink()}</>;
  }
}

/* short timestamp shown on the right (relative for recent, falls back to a date) */
function shortTime(iso: string) {
  const t = relativeTime(iso);
  return t === "just now" ? "now" : t.replace(" ago", "");
}

/* ------------------------------------------------------------------ */
/* a quiet filter dropdown (workstream / event type / person)          */
function FilterDropdown({
  open,
  onToggle,
  lead,
  value,
  emptyLabel,
  options,
  onPick,
  wide,
  renderOption,
}: {
  open: boolean;
  onToggle: () => void;
  lead: string;
  value: string | null;
  emptyLabel: string;
  options: { val: string; label: string }[];
  onPick: (val: string | null) => void;
  wide?: boolean;
  renderOption?: (o: { val: string; label: string }) => React.ReactNode;
}) {
  const current = options.find((o) => o.val === value);
  return (
    <div
      className={`dd fdd${value ? " has-value" : ""}${open ? " open" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button className="dd-trigger" type="button" onClick={onToggle}>
        <Icon name={lead} className="lead" />
        <span>{current?.label ?? emptyLabel}</span>
        <Icon name="chevron-down" className="chev" />
      </button>
      <div className={`dd-menu${wide ? " wide" : ""}`}>
        <div className={`dd-opt${!value ? " sel" : ""}`} onClick={() => onPick(null)}>
          <span className="nm">{emptyLabel}</span>
          <Icon name="check" className="check" size={15} />
        </div>
        <div className="dd-sep" />
        {options.map((o) => (
          <div
            key={o.val}
            className={`dd-opt${value === o.val ? " sel" : ""}`}
            onClick={() => onPick(o.val)}
          >
            {renderOption ? renderOption(o) : <span className="nm">{o.label}</span>}
            <Icon name="check" className="check" size={15} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProjectActivityPage({ params }: { params: { key: string } }) {
  const { key } = params;
  const { data: projectData, isLoading: projLoading } = useProject(key);
  const project = projectData?.project ?? null;
  const nodes = projectData?.nodes ?? [];

  const { data: activity, isLoading: actLoading } = useProjectActivity(project?.id ?? "");

  const [open, setOpen] = useState<null | "ws" | "type" | "person">(null);
  const [filters, setFilters] = useState<{ ws: string | null; type: string | null; person: string | null; q: string }>(
    { ws: null, type: null, person: null, q: "" },
  );

  const rows = (activity ?? []) as ActivityVM[];

  /* people who appear as actors — populate the "Anyone" dropdown */
  const people = useMemo(() => {
    const m = new Map<string, { val: string; label: string; color: string }>();
    rows.forEach((r) => {
      if (r.actor) m.set(r.actor.id, { val: r.actor.id, label: personName(r.actor), color: r.actor.avatar_color });
    });
    return Array.from(m.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [rows]);

  /* workstreams (departments) on this project */
  const workstreams = useMemo(
    () =>
      nodes
        .map((n) => (n as { department: { name: string; color: string } | null }).department)
        .filter((d): d is { name: string; color: string } => !!d)
        .map((d) => ({ val: d.name, label: d.name, color: d.color }))
        // de-dupe by name
        .filter((d, i, arr) => arr.findIndex((x) => x.val === d.val) === i),
    [nodes],
  );
  const deptColorByName = useMemo(() => new Map(workstreams.map((w) => [w.val, w.color])), [workstreams]);

  /* client-side filtering */
  const matches = (r: ActivityVM) => {
    if (filters.type && CATEGORY_BY_TYPE[r.type] !== filters.type) return false;
    if (filters.person && r.actor?.id !== filters.person) return false;
    if (filters.q) {
      const hay = [
        personName(r.actor),
        r.task?.key,
        r.task?.title,
        personName(r.toProfile),
        personName(r.fromProfile),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(filters.q.toLowerCase())) return false;
    }
    if (filters.ws && r.workstream !== filters.ws) return false;
    return true;
  };

  const filtered = useMemo(() => rows.filter(matches), [rows, filters]);

  /* group filtered rows by calendar day (already newest-first from the hook) */
  const groups = useMemo(() => {
    const out: { key: number; label: string; items: ActivityVM[] }[] = [];
    let cur: { key: number; label: string; items: ActivityVM[] } | null = null;
    filtered.forEach((r) => {
      const k = dayKey(r.created_at);
      if (!cur || cur.key !== k) {
        cur = { key: k, label: dayLabel(k), items: [] };
        out.push(cur);
      }
      cur.items.push(r);
    });
    return out;
  }, [filtered]);

  const isLoading = projLoading || actLoading;
  const hasAny = rows.length > 0;
  const hasMatches = filtered.length > 0;

  return (
    <>
      {/* ACTIVITY TAB */}
      <div className="scr-activity" onClick={() => setOpen(null)}>
        <div className="act-scroll">
          <div className="act-wrap">
            {/* filter bar */}
            <div className="act-filters">
              <FilterDropdown
                open={open === "ws"}
                onToggle={() => setOpen(open === "ws" ? null : "ws")}
                lead="layers"
                value={filters.ws}
                emptyLabel="All workstreams"
                options={workstreams}
                onPick={(v) => {
                  setFilters((f) => ({ ...f, ws: v }));
                  setOpen(null);
                }}
                renderOption={(o) => (
                  <span className="dept">
                    <span className="sw" style={{ background: deptColorByName.get(o.val) ?? "var(--slate-500)" }} />
                    {o.label}
                  </span>
                )}
              />

              <FilterDropdown
                open={open === "type"}
                onToggle={() => setOpen(open === "type" ? null : "type")}
                lead="filter"
                value={filters.type}
                emptyLabel="All events"
                wide
                options={EVENT_CATEGORIES}
                onPick={(v) => {
                  setFilters((f) => ({ ...f, type: v }));
                  setOpen(null);
                }}
                renderOption={(o) => {
                  const cat = EVENT_CATEGORIES.find((c) => c.val === o.val)!;
                  return (
                    <span className="ev">
                      <span className="eic">
                        <Icon name={cat.icon} />
                      </span>
                      {o.label}
                    </span>
                  );
                }}
              />

              <FilterDropdown
                open={open === "person"}
                onToggle={() => setOpen(open === "person" ? null : "person")}
                lead="user"
                value={filters.person}
                emptyLabel="Anyone"
                options={people}
                onPick={(v) => {
                  setFilters((f) => ({ ...f, person: v }));
                  setOpen(null);
                }}
                renderOption={(o) => {
                  const p = people.find((x) => x.val === o.val)!;
                  return (
                    <>
                      <span className="avatar xs" style={{ background: p.color }}>
                        {initials(p.label)}
                      </span>
                      <span className="who">
                        <span className="nm">{p.label}</span>
                      </span>
                    </>
                  );
                }}
              />

              <div className="search act-search" onClick={(e) => e.stopPropagation()}>
                <Icon name="search" />
                <input
                  type="text"
                  placeholder="Search activity"
                  aria-label="Search activity"
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                />
              </div>
            </div>

            {/* states */}
            {isLoading ? (
              <>
                <div className="day-divider">
                  <span>Today</span>
                </div>
                <div className="activity">
                  {[62, 48, 70, 54, 40].map((w, i) => (
                    <div className="sk-row" key={i}>
                      <span className="sk-dot sk" />
                      <span className="sk-av sk" />
                      <span className="sk-line sk" style={{ width: `${w}%` }} />
                      <span className="sk-time sk" />
                    </div>
                  ))}
                </div>
              </>
            ) : !hasAny ? (
              <div className="empty" style={{ marginTop: 48 }}>
                <div className="art">
                  <Icon name="history" />
                </div>
                <div className="et">No activity yet</div>
                <div className="es">
                  Assignments, status changes, gate decisions and comments on this project will appear here as the
                  team gets to work.
                </div>
              </div>
            ) : !hasMatches ? (
              <div className="empty" style={{ marginTop: 40 }}>
                <div className="art">
                  <Icon name="search-x" />
                </div>
                <div className="et">No matching activity</div>
                <div className="es">
                  Try a different workstream, event type, or person — or clear the search.
                </div>
              </div>
            ) : (
              groups.map((g) => (
                <Fragment key={g.key}>
                  <div className="day-divider">
                    <span>{g.label}</span>
                  </div>
                  <div className="activity">
                    {g.items.map((r) => {
                      const ic = iconFor(r.type);
                      return (
                        <div className="act-row" key={r.id}>
                          <span className={`act-ic${ic.cls ? ` ${ic.cls}` : ""}`}>
                            <Icon name={ic.name} />
                          </span>
                          <span className="avatar xs" style={{ background: r.actor?.avatar_color ?? "var(--slate-500)" }}>
                            {initials(r.actor?.full_name, r.actor?.email)}
                          </span>
                          <div className="act-body">
                            <div className="txt">
                              <b>{personName(r.actor)}</b> <Sentence row={r} />
                            </div>
                          </div>
                          <span className="act-time">{shortTime(r.created_at)}</span>
                        </div>
                      );
                    })}
                  </div>
                </Fragment>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
}
