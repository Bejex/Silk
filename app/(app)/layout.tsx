import { Sidebar } from "@/components/Sidebar";
import { FirstRunGate } from "@/components/FirstRunGate";
import CommandPalette from "@/components/CommandPalette";
import HandoffComposer from "@/components/HandoffComposer";

// Shell layout for all authenticated in-app screens. Each page supplies its own
// <header className="topbar"> and <div className="page"> inside .main.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <FirstRunGate />
      <Sidebar />
      <div className="main">{children}</div>
      {/* Global ⌘K palette — opens from anywhere (and on top-bar search clicks). */}
      <CommandPalette />
      {/* Global hand-off composer — opens via the orbit:new-handoff event (⌘K action / inbox). */}
      <HandoffComposer />
    </div>
  );
}
