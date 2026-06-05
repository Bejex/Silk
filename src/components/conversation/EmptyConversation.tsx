"use client";

import { Icon } from "@/components/Icon";

// The 'No messages yet' empty state shown when a conversation has no messages.
export function EmptyConversation({ title }: { title?: string }) {
  return (
    <div className="scr-conv-empty">
      <div className="empty">
        <div className="art">
          <Icon name="messages-square" />
        </div>
        <div className="et">No messages yet</div>
        <div className="es">
          Start the conversation{title ? ` for ${title}` : ""} — share an update or kick off a thread.
        </div>
      </div>
    </div>
  );
}
