"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useProject, useMe } from "@/hooks/queries";
import { HEALTH, shortDate, initials } from "@/lib/format";
import "@/styles/screens/flowview.css";

/* Shared project shell — renders the topbar, project sub-header and tab bar ONCE
 * so they persist across Flow / Files / Activity tab navigation (only the body
 * swaps). The Board route supplies its own distinct (3-segment) header, so it
 * opts out and renders its children directly.
 *
 * The board opt-out lives in the outer component, which only ever calls
 * usePathname() — keeping its hook count stable across board<->non-board
 * navigation. The header's data hooks live in <ProjectShell>, a child that
 * mounts/unmounts cleanly, so the Rules of Hooks are never broken. */
export default function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { key: string };
}) {
  const pathname = usePathname();
  // The board route brings its own dept-scoped header; don't double-wrap it.
  if (pathname.includes("/board/")) return <>{children}</>;
  return (
    <ProjectShell projectKey={params.key} pathname={pathname}>
      {children}
    </ProjectShell>
  );
}

function ProjectShell({
  projectKey,
  pathname,
  children,
}: {
  projectKey: string;
  pathname: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { data, isLoading } = useProject(projectKey);
  const project = data?.project ?? null;
  const me = useMe().data ?? null;
  const [copied, setCopied] = React.useState(false);

  const health = project ? HEALTH[(project as { health: string }).health] ?? { key: "a", label: "—" } : null;
  const progress = project ? (project as { progress?: number }).progress ?? 0 : 0;

  const firstDeptId = (data?.nodes ?? []).find(
    (n) => !(n as { is_milestone: boolean }).is_milestone && (n as { department_id: string | null }).department_id,
  )?.id;

  // Write affordances (Share + New task): Admins, plus the Owner/PM of ANY
  // department on this project (RLS enforces the same on the server).
  const projectDeptIds = new Set(
    (data?.nodes ?? []).map((n) => n.department?.id).filter(Boolean),
  );
  const canWrite =
    me?.profile.org_role === "admin" ||
    (me?.memberships ?? []).some(
      (m) => projectDeptIds.has(m.department_id) && (m.dept_role === "owner" || m.dept_role === "pm"),
    );

  // Shareholders are a read-only board persona: their first tab is the Brief
  // ("Overview"), and the management tabs (Board / Hand-offs) are hidden.
  const isShareholder = me?.profile?.org_role === "shareholder";

  // Active tab from the path.
  const isFlow = pathname === `/projects/${projectKey}`;
  const isTimeline = pathname.includes("/timeline");
  const isFiles = pathname.includes("/files");
  const isActivity = pathname.includes("/activity");

  const onShare = () => {
    navigator.clipboard?.writeText(window.location.origin + "/projects/" + projectKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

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
            {project ? (project as { name: string }).name : isLoading ? "Loading…" : projectKey}
          </span>
        </div>
        <div className="spacer" />
        <div
          className="search"
          style={{ width: 240, cursor: "pointer" }}
          onClick={() => window.dispatchEvent(new CustomEvent("orbit:open-command"))}
        >
          <Icon name="search" />
          Search this project<span className="k">⌘K</span>
        </div>
        <button className="icon-btn" data-toggle-theme aria-label="Toggle theme">
          <Icon name="moon-star" />
        </button>
        <span className="avatar sm" style={{ background: me?.profile?.avatar_color ?? "var(--indigo-500)" }}>
          {initials(me?.profile?.full_name, me?.profile?.email)}
        </span>
      </header>

      <div className="scr-flow">
        {/* project sub-header */}
        <div className="proj-sub">
          <div className="ps-top">
            <span className={`ps-hdot ${health?.key ?? "a"}`} />
            <span className="ps-name">{project ? (project as { name: string }).name : isLoading ? "…" : projectKey}</span>
            <span className="ps-key">{project ? (project as { key: string }).key : projectKey}</span>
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
              {canWrite && (
                <div className="ps-actions">
                  <button className="btn btn-secondary" onClick={onShare}>
                    <Icon name="share-2" />
                    {copied ? "Copied" : "Share"}
                  </button>
                  {firstDeptId ? (
                    <button
                      className="btn btn-primary"
                      onClick={() => router.push(`/projects/${projectKey}/board/${firstDeptId}`)}
                    >
                      <Icon name="plus" />
                      New task
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
          <div className="proj-tabs">
            <Link className={`ptab${isFlow ? " active" : ""}`} href={`/projects/${projectKey}`} style={{ textDecoration: "none" }}>
              <Icon name={isShareholder ? "layout-dashboard" : "git-branch"} />
              {isShareholder ? "Overview" : "Flow"}
            </Link>
            <Link
              className={`ptab${isTimeline ? " active" : ""}`}
              href={`/projects/${projectKey}/timeline`}
              style={{ textDecoration: "none" }}
            >
              <Icon name="gantt-chart-square" />
              Timeline
            </Link>
            {!isShareholder && (
              <>
                {firstDeptId ? (
                  <Link className="ptab" href={`/projects/${projectKey}/board/${firstDeptId}`} style={{ textDecoration: "none" }}>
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
              </>
            )}
            <Link className={`ptab${isFiles ? " active" : ""}`} href={`/projects/${projectKey}/files`} style={{ textDecoration: "none" }}>
              <Icon name="folder" />
              Files
            </Link>
            <Link
              className={`ptab${isActivity ? " active" : ""}`}
              href={`/projects/${projectKey}/activity`}
              style={{ textDecoration: "none" }}
            >
              <Icon name="history" />
              Activity
            </Link>
          </div>
        </div>

        {children}
      </div>
    </>
  );
}
