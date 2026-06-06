import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

import CommandPalette from "@/components/CommandPalette"
import { FirstRunGate } from "@/components/FirstRunGate"
import HandoffComposer from "@/components/HandoffComposer"
import { Sidebar } from "@/components/Sidebar"
import { isLoggedIn } from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout")({
  component: Layout,
  beforeLoad: async () => {
    if (!isLoggedIn()) {
      throw redirect({ to: "/login" })
    }
  },
})

function Layout() {
  return (
    <div className="shell">
      <FirstRunGate />
      <Sidebar />
      <div className="main">
        <Outlet />
      </div>
      <CommandPalette />
      <HandoffComposer />
    </div>
  )
}
