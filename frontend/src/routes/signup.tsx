import { createFileRoute, redirect } from "@tanstack/react-router"

// Self-hosted MVP: only the bootstrap admin can sign in; public signup is disabled.
export const Route = createFileRoute("/signup")({
  beforeLoad: () => {
    throw redirect({ to: "/login" })
  },
})
