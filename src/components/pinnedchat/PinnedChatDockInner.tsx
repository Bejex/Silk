"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useConversations, useMe } from "@/hooks/queries";
import { usePinnedChats } from "./PinnedChatsContext";
import PinnedChatWindow from "./PinnedChatWindow";
import PinnedBubble from "./PinnedBubble";
import "@/styles/screens/pinnedchat.css";

type ConvVM = NonNullable<ReturnType<typeof useConversations>["data"]>["conversations"][number];
type ProfileLite = { id: string; full_name: string | null; email: string; avatar_color: string };

// At most this many chat windows stay expanded at once; the rest fall back to
// bubbles so the dock never overruns the screen.
const MAX_OPEN = 3;

// Display bits for a collapsed bubble, derived from the cached conversation list
// (no extra query). Mirrors the rail's name logic in MessagesView. `loading`
// distinguishes "still fetching" from "this conversation no longer exists".
function deriveBubble(conv: ConvVM | undefined, myId: string | null, loading: boolean): {
  name: string;
  peer: ProfileLite | null;
  kind: string;
  unread: number;
  missing: boolean;
} {
  if (!conv) {
    return { name: loading ? "Loading…" : "Unavailable", peer: null, kind: "dm", unread: 0, missing: !loading };
  }
  const others = conv.memberProfiles.filter((p) => p.id !== myId);
  const unread = conv.unreadCount ?? 0;
  if (conv.kind === "dm") {
    const peer = others[0] ?? null;
    return { name: peer?.full_name || peer?.email?.split("@")[0] || "Direct message", peer, kind: conv.kind, unread, missing: false };
  }
  if (conv.kind === "group") {
    const name =
      conv.title ||
      others.map((p) => (p.full_name || p.email.split("@")[0]).split(" ")[0]).join(", ") ||
      "Group";
    return { name, peer: others[0] ?? null, kind: conv.kind, unread, missing: false };
  }
  // channel_project / channel_department
  return { name: conv.title || "Channel", peer: null, kind: conv.kind, unread, missing: false };
}

/* The live dock: renders the open mini-windows (right-to-left from the bottom-right
 * edge) plus the stack of collapsed bubbles. Realtime "just works" because each
 * window's ConversationPane subscribes by conversationId and shares the React Query
 * cache. */
export default function PinnedChatDockInner() {
  const { pinned, open, unpin } = usePinnedChats();
  const { data, isLoading } = useConversations();
  const { data: me } = useMe();
  const pathname = usePathname();
  const router = useRouter();

  const myId = data?.myId ?? me?.profile?.id ?? null;

  const convMap = React.useMemo(() => {
    const m = new Map<string, ConvVM>();
    (data?.conversations ?? []).forEach((c) => m.set(c.id, c));
    return m;
  }, [data]);

  // On the full Messages surface the two-pane view already covers everything, so
  // suppress the windows there and show bubbles only (avoids overlap). A bubble
  // click then navigates to that conversation in the main pane rather than trying
  // to open a window that would be suppressed anyway.
  const onMessages = pathname?.startsWith("/messages") ?? false;

  const expanded = pinned.filter((p) => !p.collapsed);
  const windowed = onMessages ? [] : expanded.slice(-MAX_OPEN);
  const windowedIds = new Set(windowed.map((p) => p.id));
  const bubbles = pinned.filter((p) => !windowedIds.has(p.id));

  return (
    <div className="scr-pin-dock">
      <div className="scr-pin-windows">
        {windowed.map((p) => (
          <PinnedChatWindow key={p.id} conversationId={p.id} />
        ))}
      </div>
      <div className="scr-pin-bubbles">
        {bubbles.map((p) => {
          const b = deriveBubble(convMap.get(p.id), myId, isLoading);
          return (
            <PinnedBubble
              key={p.id}
              name={b.name}
              peer={b.peer}
              kind={b.kind}
              unread={b.unread}
              missing={b.missing}
              onClick={() => (onMessages ? router.push(`/messages/${p.id}`) : open(p.id))}
              onUnpin={() => unpin(p.id)}
            />
          );
        })}
      </div>
    </div>
  );
}
