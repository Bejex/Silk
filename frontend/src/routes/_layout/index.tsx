import { createFileRoute } from "@tanstack/react-router"

import { Link } from "@tanstack/react-router";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useProjects } from "@/hooks/queries";
import { HEALTH, shortDate, isOverdue, initials } from "@/lib/format";
import "@/styles/screens/portfolio.css";

/* Shareholder portfolio dashboard. Ported from the Orbit prototype:
 * stat cards, project grid, and the gate-queue / at-risk side panels.
 * The prototype's inline flow drilldown is now its own route, so cards,
 * gate items and risk items navigate to /projects/[key]. */

function PortfolioPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useProjects();
  const projects = data?.projects ?? [];
  const gateQueue = data?.gateQueue ?? [];
  const atRisk = data?.atRisk ?? [];

  // RAG breakdown from each project's health value.
  const counts = { g: 0, a: 0, r: 0 };
  for (const p of projects) {
    const key = HEALTH[p.health]?.key;
    if (key) counts[key] += 1;
  }

  // Overdue items = projects past their target date.
  const overdue = projects.filter((p) => isOverdue(p.target_date));

  return (
    <div className="scr-portfolio">
      <header className="topbar">
        <div className="title">Portfolio</div>
        <div className="spacer"></div>
        <div className="search">
          <Icon name="search" />
          Search projects, gates, people
          <span className="k">⌘K</span>
        </div>
        <Link className="btn btn-primary" to="/projects/new">
          <Icon name="plus" />
          New project
        </Link>
        <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>
          DK
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div>
            {/* ===== STAT CARDS ===== */}
            <div className="stat-row">
              <div className="scard">
                <div className="k">
                  <Icon name="layout-grid" />
                  Active projects
                </div>
                <div className="v">{isLoading ? "—" : projects.length}</div>
                <div className="sub">Across all departments</div>
              </div>

              <div className="scard">
                <div className="k">
                  <Icon name="activity" />
                  Project health
                </div>
                <div className="rag-rows">
                  <div className="rag-row g">
                    <span className="d"></span>
                    <span className="lab">On track</span>
                    <span className="cnt">{counts.g}</span>
                  </div>
                  <div className="rag-row a">
                    <span className="d"></span>
                    <span className="lab">At risk</span>
                    <span className="cnt">{counts.a}</span>
                  </div>
                  <div className="rag-row r">
                    <span className="d"></span>
                    <span className="lab">Off track</span>
                    <span className="cnt">{counts.r}</span>
                  </div>
                </div>
              </div>

              <div className="scard">
                <div className="k">
                  <Icon name="shield-check" />
                  Gates awaiting approval
                </div>
                <div className="v">{isLoading ? "—" : gateQueue.length}</div>
                <div className="sub">Across the portfolio</div>
              </div>

              <div className="scard alert">
                <div className="k">
                  <Icon name="alert-triangle" />
                  Overdue items
                </div>
                <div className="v">{isLoading ? "—" : overdue.length}</div>
                <div className="sub crit">
                  {overdue.length
                    ? overdue.map((p) => p.name).slice(0, 3).join(" · ")
                    : "Nothing overdue"}
                </div>
              </div>
            </div>

            {/* ===== TWO-COLUMN BODY ===== */}
            <div className="cols">
              <div>
                <div className="section-head">
                  <div className="t">All projects</div>
                  <div className="n">
                    {projects.length} active · click any project for its flow
                  </div>
                </div>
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
                        to="/projects/$key" params={{ key: p.key }}
                        className="pcard"
                      >
                        <div className="ph">
                          <span className={`hdot ${h}`}></span>
                          <div className="htxt">
                            <div className="nm">{p.name}</div>
                            <div className="key">
                              {p.key} · {p.progress}% complete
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
                              style={{ width: `${p.progress}%` }}
                            ></div>
                          </div>
                        </div>
                        <div className="depts">
                          {(p.departments ?? []).map((d) => (
                            <span key={d.id} className="dept">
                              <span
                                className="sw"
                                style={{ background: d.color }}
                              ></span>
                              {d.name}
                            </span>
                          ))}
                        </div>
                        <div className="bn-wrap">
                          <span className="bn-cap">Current bottleneck</span>
                          <span className={`bn ${hasBn ? "warn" : "clear"}`}>
                            <Icon
                              name={hasBn ? "hourglass" : "check-circle-2"}
                            />
                            {hasBn
                              ? p.bottleneck!.name
                              : "On schedule · no blockers"}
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
              </div>

              <aside>
                <div className="panel">
                  <div className="panel-head">
                    <div className="t">Gates awaiting approval</div>
                    <span className="n">{gateQueue.length}</span>
                  </div>
                  <div>
                    {!isLoading && gateQueue.length === 0 && (
                      <div className="gate-item">
                        <div className="gi-body">
                          <div className="gi-s">No gates awaiting approval.</div>
                        </div>
                      </div>
                    )}
                    {gateQueue.map((g) => (
                      <div
                        key={g.id}
                        className="gate-item"
                        onClick={() => navigate({ to: "/projects/$key", params: { key: g.projectKey } })}
                      >
                        <span
                          className="avatar sm"
                          style={{ background: "var(--slate-500)" }}
                        >
                          {initials(g.deptName)}
                        </span>
                        <div className="gi-body">
                          <div className="gi-t">{g.title}</div>
                          <div className="gi-s">
                            <span className="gi-proj">{g.projectKey}</span>
                            <span className="dept">
                              <span
                                className="sw"
                                style={{ background: "var(--slate-400)" }}
                              ></span>
                              {g.deptName}
                            </span>
                          </div>
                        </div>
                        <span className="badge wait">
                          <span className="d"></span>Awaiting
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-head">
                    <div className="t">At-risk projects</div>
                    <span className="n">{atRisk.length}</span>
                  </div>
                  <div>
                    {!isLoading && atRisk.length === 0 && (
                      <div className="risk-item">
                        <div className="ri-body">
                          <div className="ri-s">All projects on track.</div>
                        </div>
                      </div>
                    )}
                    {atRisk.map((p) => {
                      const h = HEALTH[p.health]?.key ?? "a";
                      return (
                        <div
                          key={p.id}
                          className="risk-item"
                          onClick={() => navigate({ to: "/projects/$key", params: { key: p.key } })}
                        >
                          <span className={`hdot ${h}`}></span>
                          <div className="ri-body">
                            <div className="ri-t">{p.name}</div>
                            <div className="ri-s">
                              <Icon name="hourglass" />
                              {p.bottleneck
                                ? p.bottleneck.name
                                : HEALTH[p.health]?.label ?? "At risk"}
                            </div>
                          </div>
                          <span className="chev">
                            <Icon name="chevron-right" />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_layout/")({
  component: PortfolioPage,
})
