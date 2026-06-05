"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import ConversationPane from "@/components/conversation/ConversationPane";
import { usePinnedChats } from "./PinnedChatsContext";

/* A single floating mini-window: a fixed-size frame wrapping ConversationPane in
 * its compact "floating" variant. The titlebar controls (minimize / open-full /
 * close) are rendered by ConversationPane and wired back through these callbacks. */
export default function PinnedChatWindow({ conversationId }: { conversationId: string }) {
  const { collapse, unpin } = usePinnedChats();
  const router = useRouter();

  return (
    <section className="scr-pin-win">
      <ConversationPane
        conversationId={conversationId}
        variant="floating"
        onMinimize={() => collapse(conversationId)}
        // Navigate to the full surface; the dock's pathname guard hides the window
        // on /messages on its own, so we DON'T collapse here — the chat stays
        // expanded and the window reappears (non-destructively) when you leave.
        onExpand={() => router.push(`/messages/${conversationId}`)}
        onClose={() => unpin(conversationId)}
      />
    </section>
  );
}
