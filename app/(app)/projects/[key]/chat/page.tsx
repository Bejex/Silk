"use client";

import ConversationPane from "@/components/conversation/ConversationPane";
import { useProject, useProjectChannel } from "@/hooks/queries";

/* Project channel conversation. The project sub-header + tab bar live in the
 * shared project layout; this body hands the project's channel to
 * ConversationPane. (Route is no longer linked from the tab bar.) */
export default function ProjectChatPage({ params }: { params: { key: string } }) {
  const { key } = params;
  const { data, isLoading } = useProject(key);
  const project = data?.project ?? null;
  const { data: channel } = useProjectChannel(project?.id ?? "");

  return channel ? (
    <ConversationPane conversationId={channel.id} />
  ) : (
    <div style={{ padding: 32, color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
      {isLoading ? "Loading…" : "No channel for this project yet."}
    </div>
  );
}
