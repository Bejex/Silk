import { Sidebar } from "@/components/Sidebar";
import { FirstRunGate } from "@/components/FirstRunGate";
import { GlobalOverlays } from "@/components/GlobalOverlays";
import { NotificationsBell } from "@/components/NotificationsBell";
import MeetingController from "@/components/meeting/MeetingController";
import { PinnedChatsProvider } from "@/components/pinnedchat/PinnedChatsContext";
import PinnedChatDock from "@/components/pinnedchat/PinnedChatDock";
import CalendarReminderWatcher from "@/components/calendar/CalendarReminderWatcher";

// Shell layout for all authenticated in-app screens. Each page supplies its own
// <header className="topbar"> and <div className="page"> inside .main.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // Pinned-chat state wraps the whole shell so the conversation header, the
    // Messages rail rows, and the floating dock all share the same pinned set.
    <PinnedChatsProvider>
      <div className="shell">
        <FirstRunGate />
        <Sidebar />
        <div className="main">{children}</div>
        {/* Single global notifications bell, fixed to the top-right of every in-app page. */}
        <div className="global-bell">
          <NotificationsBell />
        </div>
        {/* Global ⌘K palette + hand-off composer — lazy-loaded (render nothing until opened). */}
        <GlobalOverlays />
        {/* Global meeting overlay — start huddle / join (lobby) / schedule, via orbit:*-meeting events. */}
        <MeetingController />
        {/* Messenger-style floating pinned chats — bubbles + mini-windows, lazy-loaded. */}
        <PinnedChatDock />
        {/* Global calendar reminder watcher — pre-event toasts + fires into the bell. */}
        <CalendarReminderWatcher />
      </div>
    </PinnedChatsProvider>
  );
}
