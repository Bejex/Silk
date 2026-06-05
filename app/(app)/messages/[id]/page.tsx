"use client";

import { useParams } from "next/navigation";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMe } from "@/hooks/queries";
import MessagesView from "@/components/messages/MessagesView";

// Messages with a conversation selected — same two-pane shell as /messages, with
// the [id] conversation highlighted in the rail and rendered in the right pane.
export default function MessageThreadPage() {
  const params = useParams<{ id: string }>();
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
      <MessagesView selectedId={params.id} />
    </>
  );
}
