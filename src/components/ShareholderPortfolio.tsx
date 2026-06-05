"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ProjectCard } from "@/components/ProjectCard";
import { useMe, useProjects } from "@/hooks/queries";
import { HEALTH, isOverdue, initials } from "@/lib/format";
import "@/styles/screens/portfolio.css";

/* The board/oversight reading of the portfolio. Same ported .scr-portfolio shell
 * and components as the operations view — just less of it: the operational
 * "gates awaiting approval" stat + side panel are dropped (a shareholder doesn't
 * action gates; dept Owners/PMs do), the cards use plain language, and the
 * remaining signal — health + what's overdue + what's at risk — leads. Cards
 * navigate to the project Brief (the shareholder default for /projects/[key]). */
export function ShareholderPortfolio() {
  const { data, isLoading } = useProjects();
  const me = useMe().data?.profile ?? null;
  const projects = data?.projects ?? [];
  const atRisk = data?.atRisk ?? [];

  const counts = { g: 0, a: 0, r: 0 };
  for (const p of projects) {
    const key = HEALTH[p.health]?.key;
    if (key) counts[key] += 1;
  }
  const overdue = projects.filter((p) => isOverdue(p.target_date));

  return (
    <div className="scr-portfolio">
      <header className="topbar">
        <div className="title">Portfolio</div>
        <div className="spacer"></div>
        <Link className="btn btn-primary" href="/projects/new">
          <Icon name="plus" />
          New project
        </Link>
        <span className="avatar sm" style={{ background: me?.avatar_color ?? "var(--indigo-500)" }}>
          {initials(me?.full_name, me?.email)}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div>
            {/* ===== STAT CARDS (board-level signal only) ===== */}
            <div className="stat-row">
              <div className="scard">
                <div className="k">
                  <span className="ic">
                    <Icon name="layout-grid" />
                  </span>
                  Active projects
                </div>
                <div className="v">{isLoading ? "—" : projects.length}</div>
                <div className="sub">Across the portfolio</div>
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
                    {projects.length} active · click any project for its status &amp; goal
                  </div>
                </div>
                <div className="pgrid">
                  {isLoading && <div className="n">Loading projects…</div>}
                  {!isLoading && projects.length === 0 && (
                    <div className="n">No projects yet.</div>
                  )}
                  {projects.map((p) => (
                    <ProjectCard key={p.id} project={p} plainLanguage />
                  ))}
                </div>
              </div>

              <aside>
                <div className="panel">
                  <div className="panel-head">
                    <div className="t">Needs attention</div>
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
                        <Link key={p.id} className="risk-item" href={`/projects/${p.key}`}>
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
