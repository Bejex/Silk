"use client";

import * as React from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useConversations, useDepartments, useMe, useProjects } from "@/hooks/queries";
import { useRealtimeConversations } from "@/hooks/realtime";
import { NewMessagePopover } from "@/components/NewMessagePopover";
import ConversationPane from "@/components/conversation/ConversationPane";
import { usePinnedChats } from "@/components/pinnedchat/PinnedChatsContext";
import "@/styles/screens/messages.css";
import "@/styles/screens/conversation.css";

type ProfileLite = { id: string; full_name: string | null; email: string; avatar_color: string };
type ConvVM = NonNullable<ReturnType<typeof useConversations>["data"]>["conversations"][number];

// A short clock/relative label for a conversation's last activity ("9:15 AM", "Yesterday").
function rowTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86_400_000);
  if (diff === 0) return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (diff === 1) return "Yesterday";
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const firstName = (p: ProfileLite | null | undefined) =>
  (p?.full_name || p?.email?.split("@")[0] || "").split(" ")[0];

const MENTION_RE = /@\[\[([0-9a-f-]{36})\]\]/gi;

// Resolve '@[[uuid]]' storage tokens in a preview line to '@Name' using the
// conversation's own members; unknown ids collapse to '@…' so no raw token leaks.
function resolveMentions(body: string, members: ProfileLite[]): string {
  return body.replace(MENTION_RE, (_m, id: string) => {
    const p = members.find((x) => x.id === id);
    const name = p?.full_name || p?.email?.split("@")[0];
    return name ? `@${name}` : "@…";
  });
}

/* Two-pane Messages surface. The left rail lists my conversations grouped by kind
 * (DMs / Groups / Channels); selecting a row navigates to /messages/[id], rendering
 * ConversationPane on the right. Routes pass selectedId so the rail highlights the
 * active conversation; with none selected the empty-state pane shows instead. */
export default function MessagesView({ selectedId }: { selectedId?: string }) {
  const { data, isLoading } = useConversations();
  const { data: departments } = useDepartments();
  const { data: projectsData } = useProjects();
  const { data: me } = useMe();

  const { pin, unpin, isPinned } = usePinnedChats();

  // Keep the rail list, previews, and unread badges live as conversations change.
  useRealtimeConversations();

  const [filter, setFilter] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);
  const newMsgRef = React.useRef<HTMLDivElement>(null);

  const myId = data?.myId ?? me?.profile?.id ?? null;
  const deptById = React.useMemo(
    () => new Map((departments ?? []).map((d) => [d.id, d])),
    [departments],
  );
  const projectById = React.useMemo(
    () => new Map((projectsData?.projects ?? []).map((p) => [p.id, p])),
    [projectsData],
  );

  // Close the new-message popover only when a mousedown lands outside the wrapper
  // (which also contains the popover, so inner clicks are preserved).
  React.useEffect(() => {
    if (!newOpen) return;
    const onDown = (e: MouseEvent) => {
      if (newMsgRef.current && !newMsgRef.current.contains(e.target as Node)) setNewOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [newOpen]);

  // Derive a row's display name from its kind: channel title / dept name / peer name / member list.
  function rowName(c: ConvVM): string {
    if (c.kind === "channel_project")
      return (c.project_id ? projectById.get(c.project_id)?.name : null) ?? c.title ?? "Channel";
    if (c.kind === "channel_department")
      return (c.department_id ? deptById.get(c.department_id)?.name : null) ?? c.title ?? "Channel";
    const others = c.memberProfiles.filter((p) => p.id !== myId);
    if (c.kind === "dm") return others[0]?.full_name || others[0]?.email?.split("@")[0] || "Direct message";
    return c.title || others.map((p) => firstName(p)).join(", ") || "Group";
  }

  // The preview line: "<author>: <body>" (own messages read "You:").
  function preview(c: ConvVM): React.ReactNode {
    if (!c.lastMessage) return <span className="cv-prev">No messages yet</span>;
    const a = c.lastMessage.author;
    const label = a ? (a.id === myId ? "You: " : `${firstName(a)}: `) : "";
    const showLabel = c.kind !== "dm" || a?.id === myId;
    return (
      <span className="cv-prev">
        {showLabel && label ? <span className="me">{label}</span> : null}
        {resolveMentions(c.lastMessage.body, c.memberProfiles)}
      </span>
    );
  }

  const conversations = data?.conversations ?? [];
  const q = filter.trim().toLowerCase();
  const matches = (c: ConvVM) =>
    !q ||
    rowName(c).toLowerCase().includes(q) ||
    c.memberProfiles.some((p) => (p.full_name ?? p.email).toLowerCase().includes(q));

  const filtered = conversations.filter(matches);
  const dms = filtered.filter((c) => c.kind === "dm");
  const groups = filtered.filter((c) => c.kind === "group");
  const channels = filtered.filter((c) => c.kind === "channel_project" || c.kind === "channel_department");

  function Row({ c }: { c: ConvVM }) {
    const others = c.memberProfiles.filter((p) => p.id !== myId);
    let lead: React.ReactNode;
    if (c.kind === "dm") {
      const peer = others[0] ?? null;
      lead = (
        <span className="avatar" style={{ background: peer?.avatar_color ?? "var(--slate-500)" }}>
          {initials(peer?.full_name, peer?.email)}
        </span>
      );
    } else if (c.kind === "group") {
      lead = (
        <span className="avatar-stack">
          {others.slice(0, 2).map((p) => (
            <span key={p.id} className="avatar" style={{ background: p.avatar_color }}>
              {initials(p.full_name, p.email)}
            </span>
          ))}
        </span>
      );
    } else {
      lead = (
        <span className="scr-ch-ic">
          <Icon name="hash" />
        </span>
      );
    }

    return (
      <Link
        className={`scr-cvrow${selectedId === c.id ? " active" : ""}${c.unreadCount > 0 ? " unread" : ""}`}
        href={`/messages/${c.id}`}
      >
        <span className="lead">{lead}</span>
        <span className="cv-body">
          <span className="cv-top">
            <span className="cv-name">{rowName(c)}</span>
            <span className="cv-time">{rowTime(c.lastMessage?.created_at)}</span>
          </span>
          <span className="cv-bot">
            {preview(c)}
            {c.unreadCount > 0 ? <span className="badge-n">{c.unreadCount}</span> : null}
          </span>
        </span>
        <button
          className={`scr-cvrow-pin${isPinned(c.id) ? " on" : ""}`}
          type="button"
          aria-label={isPinned(c.id) ? "Unpin from screen" : "Pin to screen"}
          title={isPinned(c.id) ? "Unpin from screen" : "Pin to screen"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isPinned(c.id)) unpin(c.id);
            else pin(c.id);
          }}
        >
          <Icon name={isPinned(c.id) ? "pin-off" : "pin"} size={14} />
        </button>
      </Link>
    );
  }

  return (
    <div className="page msgs">
      <div className="scr-msgs">
        {/* left rail — conversation list */}
        <div className="scr-rail">
          <div className="scr-rail-head">
            <div className="top">
              <h2>Messages</h2>
              <div className={`scr-newmsg${newOpen ? " open" : ""}`} ref={newMsgRef}>
                <button className="btn sm btn-primary" onClick={() => setNewOpen((o) => !o)}>
                  <Icon name="pen-square" />
                  New message
                </button>
                <NewMessagePopover open={newOpen} onClose={() => setNewOpen(false)} />
              </div>
            </div>

            <label className="scr-filter">
              <Icon name="search" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter conversations"
                aria-label="Filter conversations"
              />
            </label>
          </div>

          <div className="scr-list">
            {isLoading ? (
              <div className="scr-np-empty show">Loading conversations…</div>
            ) : filtered.length === 0 ? (
              <div className="scr-np-empty show">
                {q ? "No conversations match." : "No conversations yet."}
              </div>
            ) : (
              <>
                {dms.length > 0 && (
                  <>
                    <div className="scr-sec">Direct messages</div>
                    {dms.map((c) => (
                      <Row key={c.id} c={c} />
                    ))}
                  </>
                )}
                {groups.length > 0 && (
                  <>
                    <div className="scr-sec">Group messages</div>
                    {groups.map((c) => (
                      <Row key={c.id} c={c} />
                    ))}
                  </>
                )}
                {channels.length > 0 && (
                  <>
                    <div className="scr-sec">Channels</div>
                    {channels.map((c) => (
                      <Row key={c.id} c={c} />
                    ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* right pane — the selected conversation */}
        <div className="scr-pane">
          {selectedId ? (
            <div className="scr-cvpane active">
              <ConversationPane conversationId={selectedId} />
            </div>
          ) : (
            <div className="scr-empty-pane active">
              <div className="empty">
                <div className="art">
                  <Icon name="messages-square" />
                </div>
                <div className="et">Select a conversation</div>
                <div className="es">Choose a conversation from the list, or start a new message to begin.</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
