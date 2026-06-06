import { createFileRoute, Link } from "@tanstack/react-router";

import { Icon } from "@/components/Icon";
import { ProjectGrid } from "@/components/ProjectGrid";
import { TopbarAvatar } from "@/components/TopbarAvatar";
import { useProjects } from "@/hooks/queries";
import { usePermissions } from "@/hooks/usePermissions";
import "@/styles/screens/portfolio.css";

export function ProjectsPage() {
  const { canCreateProject } = usePermissions();
  const { data, isLoading } = useProjects();
  const projects = data?.projects ?? [];

  return (
    <div className="scr-portfolio">
      <header className="topbar">
        <div className="title">Projects</div>
        <div className="spacer"></div>
        <div className="search">
          <Icon name="search" />
          Search projects, gates, people
          <span className="k">⌘K</span>
        </div>
        {canCreateProject && (
          <Link className="btn btn-primary" to="/projects/new">
            <Icon name="plus" />
            New project
          </Link>
        )}
        <TopbarAvatar />
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="section-head">
            <div className="t">All projects</div>
            <div className="n">
              {isLoading ? "Loading…" : `${projects.length} active · click any project for its flow`}
            </div>
          </div>
          <ProjectGrid projects={projects} isLoading={isLoading} />
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_layout/projects/")({
  component: ProjectsPage,
});
