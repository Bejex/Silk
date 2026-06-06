import { createFileRoute, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_layout/projects/$key")({
  component: ProjectLayout,
})

function ProjectLayout() {
  return <Outlet />
}
