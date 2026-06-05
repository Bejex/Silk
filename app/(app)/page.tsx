"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ProjectCard } from "@/components/ProjectCard";
import { ShareholderPortfolio } from "@/components/ShareholderPortfolio";
import { useMe, useProjects } from "@/hooks/queries";
import { HEALTH, isOverdue, initials } from "@/lib/format";
import "@/styles/screens/portfolio.css";

/* Portfolio dashboard. Ported from the Orbit prototype: stat cards, project grid,
 * and the gate-queue / at-risk side panels. Cards / gate items / risk items
 * navigate to /projects/[key]. Shareholders get a lighter board/oversight variant
 * (see the role branch); admins and members keep this full operations view. */

export default function PortfolioPage() {
  // Board/oversight personas get a stripped-down portfolio; everyone else gets the
  // full operations dashboard. Branch in a thin wrapper so each variant's data
  // hooks stay cleanly scoped to its own component (Rules of Hooks).
  const role = useMe().data?.profile?.org_role;
  if (role === "shareholder") return <ShareholderPortfolio />;
  return <OrgPortfolio />;
}

function OrgPortfolio() {
  const { data, isLoading } = useProjects();
  // Only admins/shareholders can create projects (create_project RPC + RLS reject
  // everyone else). Gate the CTA so a dept boss / member never hits that hard error.
  const role = useMe().data?.profile?.org_role;
  const canCreate = role === "admin" || role === "shareholder";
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
        {canCreate && (
          <Link className="btn btn-primary" href="/projects/new">
            <Icon name="plus" />
            New project
          </Link>
        )}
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
                  <span className="ic">
                    <Icon name="layout-grid" />
                  </span>
                  Active projects
                </div>
                <div className="v">{isLoading ? "—" : projects.length}</div>
                <div className="sub">Across all departments</div>
              </div>

              <div className="scard">
                <div className="k">
                  <span className="ic">
                    <Icon name="activity" />
                  </span>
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
                  <span className="ic">
                    <Icon name="shield-check" />
                  </span>
                  Gates awaiting approval
                </div>
                <div className="v">{isLoading ? "—" : gateQueue.length}</div>
                <div className="sub">Across the portfolio</div>
              </div>

              <div className="scard alert">
                <div className="k">
                  <span className="ic">
                    <Icon name="alert-triangle" />
                  </span>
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
                  {projects.map((p) => (
                    <ProjectCard key={p.id} project={p} />
                  ))}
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
                      <Link
                        key={g.id}
                        className="gate-item"
                        href={`/projects/${g.projectKey}`}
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
                      </Link>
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
                        <Link
                          key={p.id}
                          className="risk-item"
                          href={`/projects/${p.key}`}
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
                        </Link>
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
