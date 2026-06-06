import { createFileRoute, useNavigate } from "@tanstack/react-router"

import { CreateProjectModal } from "@/components/CreateProjectModal";
import { ProjectsPage } from "./projects.index";

function CreateProjectRoute() {
  const navigate = useNavigate();

  return (
    <>
      <ProjectsPage />
      <CreateProjectModal onClose={() => navigate({ to: "/projects" })} />
    </>
  );
}

export const Route = createFileRoute("/_layout/projects/new")({
  component: CreateProjectRoute,
})
