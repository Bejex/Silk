"use client";

import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMe } from "@/hooks/queries";
import MessagesView from "@/components/messages/MessagesView";

// Messages — two-pane DM / group / channel inbox. No conversation selected yet,
// so the right pane shows the "Select a conversation" empty state.
export default function MessagesPage() {
  const { data: me } = useMe();
  return (
    <>
      <header className="topbar">
        <div className="title">Messages</div>
        <div className="spacer" />
        <div className="search" style={{ width: 220 }}>
          <Icon name="search" />
          Search
          <span className="k">⌘K</span>
        </div>
        <span className="avatar sm" style={{ background: me?.profile?.avatar_color ?? "var(--slate-500)" }}>
          {initials(me?.profile?.full_name, me?.profile?.email)}
        </span>
      </header>
      <MessagesView />
    </>
  );
}
