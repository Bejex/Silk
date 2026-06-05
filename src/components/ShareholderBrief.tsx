"use client";

import { Icon } from "@/components/Icon";
import { useProject } from "@/hooks/queries";
import { WS_STATUS, shortDate, isOverdue } from "@/lib/format";
import "@/styles/screens/brief.css";

/* The shareholder's read of a single project: the goal, where it stands in plain
 * language (no "gate"/"workstream" jargon), the timeline, and which departments
 * are involved / blocking. Renders as the default body of /projects/[key] for
 * shareholders, inside the shared project shell (which already supplies the
 * health / progress / target sub-header). Reuses useProject — no new queries. */

type ProjectData = NonNullable<ReturnType<typeof useProject>["data"]>;
type Node = ProjectData["nodes"][number];
type Tone = "good" | "warn" | "bad";

export function ShareholderBrief({ projectKey }: { projectKey: string }) {
  const { data, isLoading } = useProject(projectKey);
  const project = data?.project ?? null;
  const nodes: Node[] = (data?.nodes ?? []).filter((n) => !n.is_milestone);

  if (isLoading || !project) {
    return (
      <div className="brief">
        <div className="brief-inner">
          <div className="bcard">{isLoading ? "Loading…" : "Project not found."}</div>
        </div>
      </div>
    );
  }

  const overdue = isOverdue(project.target_date);

  // The current blocker, derived exactly like the portfolio's bottleneck: a
  // blocked department first, otherwise one waiting on an upstream approval.
  const blocker =
    nodes.find((n) => n.status === "blocked") ?? nodes.find((n) => n.status === "waiting") ?? null;
  const blockerName = blocker?.department?.name ?? "another team";

  // Plain-language status reason — the "why" behind the health dot in the header.
  let reason: { tone: Tone; icon: string; text: string };
  if (blocker?.status === "blocked") {
    reason = { tone: "bad", icon: "alert-triangle", text: `Blocked — waiting on ${blockerName}` };
  } else if (blocker) {
    reason = { tone: "warn", icon: "hourglass", text: `Waiting on ${blockerName}` };
  } else if (overdue) {
    reason = { tone: "bad", icon: "calendar-x", text: "Past its target date" };
  } else {
    reason = { tone: "good", icon: "check-circle-2", text: "On track — no blockers" };
  }

  const description = (project.description ?? "").trim();

  return (
    <div className="brief">
      <div className="brief-inner">
        {/* Goal — the objective, surfaced from project.description */}
        <div className="bcard">
          <div className="h">
            <Icon name="flag" /> Goal
          </div>
          {description ? (
            <div className="b-goal">{description}</div>
          ) : (
            <div className="b-goal empty">No objective has been set for this project yet.</div>
          )}
        </div>

        {/* Where it stands — plain-language reason + timeline */}
        <div className="bcard">
          <div className="h">
            <Icon name="gauge" /> Where it stands
          </div>
          <div className={`b-reason ${reason.tone}`}>
            <Icon name={reason.icon} />
            {reason.text}
          </div>
          <div className="b-timeline">
            <div className="ps-metric">
              <span className="k">Started</span>
              <span className="v">{shortDate(project.start_date)}</span>
            </div>
            <div className="ps-metric">
              <span className="k">Target</span>
              <span className={`v ${overdue ? "red" : ""}`}>{shortDate(project.target_date)}</span>
            </div>
            <div className="ps-metric">
              <span className="k">Progress</span>
              <span className="v">{project.progress}%</span>
            </div>
          </div>
        </div>

        {/* Departments involved — who's doing what, who's blocking */}
        <div className="bcard">
          <div className="h">
            <Icon name="building-2" /> Departments involved
          </div>
          {nodes.length === 0 ? (
            <div className="b-goal empty">No departments assigned yet.</div>
          ) : (
            <div className="b-depts">
              {nodes.map((n) => {
                const st = WS_STATUS[n.status] ?? { cls: "ns", label: String(n.status) };
                const isBlocking = !!blocker && n.id === blocker.id;
                return (
                  <div key={n.id} className="b-deptrow">
                    <span className="dept">
                      <span className="sw" style={{ background: n.department?.color ?? "var(--slate-400)" }}></span>
                      {n.department?.name ?? "—"}
                    </span>
                    <span className="grow" />
                    {isBlocking && <span className="flagtxt">Needs attention</span>}
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
