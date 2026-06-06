"use client";

import { Link } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import type { ProjectSummary } from "@/hooks/queries";
import { HEALTH, shortDate, isOverdue } from "@/lib/format";

type ProjectWithGate = ProjectSummary & {
  nextGate?: { title: string; deptName: string } | null;
};

export function ProjectGrid({
  projects,
  isLoading,
}: {
  projects: ProjectWithGate[];
  isLoading: boolean;
}) {
  return (
    <div className="pgrid">
      {isLoading && <div className="n">Loading projects…</div>}
      {!isLoading && projects.length === 0 && (
        <div className="n">No projects yet.</div>
      )}
      {projects.map((p) => {
        const h = HEALTH[p.health]?.key ?? "a";
        const over = isOverdue(p.target_date);
        const hasBn = !!p.bottleneck;
        return (
          <Link
            key={p.id}
            to="/projects/$key"
            params={{ key: p.key }}
            className="pcard"
          >
            <div className="ph">
              <span className={`hdot ${h}`}></span>
              <div className="htxt">
                <div className="nm">{p.name}</div>
                <div className="key">
                  {p.key} · {p.progress ?? 0}% complete
                </div>
              </div>
              <span className="arrow">
                <Icon name="chevron-right" />
              </span>
            </div>
            <div className="pbar" style={{ width: "100%" }}>
              <div className="track">
                <div
                  className={`fill ${h === "g" ? "green" : ""}`}
                  style={{ width: `${p.progress ?? 0}%` }}
                ></div>
              </div>
            </div>
            <div className="depts">
              {(p.departments ?? []).map((d) => (
                <span key={d.id} className="dept">
                  <span className="sw" style={{ background: d.color }}></span>
                  {d.name}
                </span>
              ))}
            </div>
            <div className="bn-wrap">
              <span className="bn-cap">Current bottleneck</span>
              <span className={`bn ${hasBn ? "warn" : "clear"}`}>
                <Icon name={hasBn ? "hourglass" : "check-circle-2"} />
                {hasBn ? p.bottleneck!.name : "On schedule · no blockers"}
              </span>
            </div>
            <div className="foot">
              {p.nextGate ? (
                <span className="gate pending">
                  <Icon name="clock" />
                  {p.nextGate.title}
                </span>
              ) : (
                <span className="gate approved">
                  <Icon name="check-circle-2" />
                  No open gates
                </span>
              )}
              <span className={`target ${over ? "over" : ""}`}>
                <Icon name={over ? "calendar-x" : "calendar"} />
                {over ? "Overdue · " : "Target "}
                {shortDate(p.target_date)}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
