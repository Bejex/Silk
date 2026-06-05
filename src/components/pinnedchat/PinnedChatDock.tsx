"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { usePinnedChats } from "./PinnedChatsContext";

// Defer the real dock (which pulls in ConversationPane + its whole query/realtime
// graph) until something is actually pinned — until then this gate renders nothing
// and costs nothing.
const PinnedChatDockInner = dynamic(() => import("./PinnedChatDockInner"), { ssr: false });

export default function PinnedChatDock() {
  const { pinned } = usePinnedChats();
  if (pinned.length === 0) return null;
  return <PinnedChatDockInner />;
}
