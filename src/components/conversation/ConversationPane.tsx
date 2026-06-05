"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useConversation, useMessages, useDepartments, useProfiles, useProjects } from "@/hooks/queries";
import { useRealtimeMessages, useTypingPresence } from "@/hooks/realtime";
import { MessageGroup } from "./MessageGroup";
import { Composer, toMentionTargets } from "./Composer";
import { TypingIndicator } from "./TypingIndicator";
import { EmptyConversation } from "./EmptyConversation";
import CallBanner from "@/components/meeting/CallBanner";
import { usePinnedChats } from "@/components/pinnedchat/PinnedChatsContext";
import type { MessageVM, ProfileLite } from "./types";
import "@/styles/screens/conversation.css";
import "@/styles/screens/msgactions.css";

// Day-divider label for a message timestamp ("Today" / "Yesterday" / weekday + date).
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// A rendered chunk of the list: either a day divider or an author group.
type ListItem =
  | { kind: "day"; key: string; label: string }
  | { kind: "group"; key: string; messages: MessageVM[] };

// Group messages by day, then by consecutive same-author runs within each day.
function buildList(messages: MessageVM[]): ListItem[] {
  const items: ListItem[] = [];
  let lastDay = "";
  let run: MessageVM[] = [];
  const flush = () => {
    if (run.length) {
      items.push({ kind: "group", key: run[0].id, messages: run });
      run = [];
    }
  };
  for (const m of messages) {
    const dk = dayKey(m.created_at);
    if (dk !== lastDay) {
      flush();
      items.push({ kind: "day", key: `day-${dk}`, label: dayLabel(m.created_at) });
      lastDay = dk;
    } else if (run.length && run[0].author_id !== m.author_id) {
      flush();
    }
    run.push(m);
  }
  flush();
  return items;
}

type ConversationPaneProps = {
  conversationId: string;
  // "floating" swaps the full header for a compact window titlebar (used by the
  // pinned-chat dock); the body — list, typing, composer — is identical.
  variant?: "full" | "floating";
  onMinimize?: () => void; // floating only — collapse the window to a bubble
  onExpand?: () => void; // floating only — open the full /messages surface
  onClose?: () => void; // floating only — unpin
};

/* The reusable conversation pane: project channel, department channel, or DM / group.
 * Header adapts to conversation.kind; the list is grouped by author + day; the composer
 * sends with @-mention autocomplete. "Start call" dispatches an 'orbit:start-meeting'
 * window event (the meeting overlay is wired in WF-4). With variant="floating" the
 * header becomes a compact titlebar with minimize / open-full / close controls. */
export default function ConversationPane({
  conversationId,
  variant = "full",
  onMinimize,
  onExpand,
  onClose,
}: ConversationPaneProps) {
  const { pin, unpin, isPinned } = usePinnedChats();
  const { data, isLoading } = useConversation(conversationId);
  const { data: messages } = useMessages(conversationId);
  const { data: departments } = useDepartments();
  const { data: projectsData } = useProjects();
  const { data: roster } = useProfiles();
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const ddRef = React.useRef<HTMLDivElement | null>(null);
  const [ddOpen, setDdOpen] = React.useState(false);
  const [replyTarget, setReplyTarget] = React.useState<MessageVM | null>(null);

  // Stream new messages into the open thread, and surface live typing presence.
  useRealtimeMessages(conversationId);
  const { typers, notifyTyping } = useTypingPresence(conversationId);

  const msgs = (messages ?? []) as MessageVM[];

  // Keep scrolled to the latest message as new ones arrive.
  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length, conversationId]);

  // Drop any pending reply target when switching conversations.
  React.useEffect(() => {
    setReplyTarget(null);
  }, [conversationId]);

  // Close the header overflow menu on outside mousedown / Escape (mirrors NotificationsBell).
  React.useEffect(() => {
    if (!ddOpen) return;
    const onDown = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDdOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ddOpen]);

  const profilesById = React.useMemo(() => {
    const map = new Map<string, ProfileLite>();
    (roster ?? []).forEach((p) => map.set(p.id, p as ProfileLite));
    return map;
  }, [roster]);

  // Mention targets (channel members, with whole-roster fallback so anyone is
  // reachable) — memoized so the Composer's mention list doesn't rebuild on
  // unrelated re-renders of this pane (e.g. typing, scroll, menu toggles).
  const mentionTargets = React.useMemo(() => {
    if (!data) return [];
    const members = data.members.map((m) => m.profile).filter(Boolean) as ProfileLite[];
    const pool = members.length ? members : ((roster ?? []) as ProfileLite[]);
    return toMentionTargets(pool);
  }, [data, roster]);

  if (isLoading || !data) {
    // Floating windows keep a working titlebar (minimize / close) while loading,
    // so a slow fetch never leaves a blank box you can't dismiss.
    if (variant === "floating") {
      return (
        <section className="scr-conv scr-conv-floating">
          <header className="scr-pin-titlebar">
            <span className="scr-pin-tb-main">
              <span className="avatar sm" style={{ background: "var(--slate-400)" }} />
              <span className="scr-pin-tb-name">Loading…</span>
            </span>
            <div className="scr-pin-tb-actions">
              <button className="btn icon btn-ghost sm" type="button" aria-label="Minimize" onClick={onMinimize}>
                <Icon name="minimize-2" />
              </button>
              <button className="btn icon btn-ghost sm" type="button" aria-label="Close" onClick={onClose}>
                <Icon name="x" />
              </button>
            </div>
          </header>
          <div className="scr-pin-loading">Loading…</div>
        </section>
      );
    }
    return <section className="scr-conv" />;
  }

  const convo = data.conversation;
  const memberProfiles = data.members
    .map((m) => m.profile)
    .filter(Boolean) as ProfileLite[];
  const others = memberProfiles.filter((p) => p.id !== data.myId);

  // Derive header bits from the conversation kind.
  const dept = convo.department_id
    ? (departments ?? []).find((d) => d.id === convo.department_id) ?? null
    : null;
  const project = convo.project_id
    ? (projectsData?.projects ?? []).find((p) => p.id === convo.project_id) ?? null
    : null;
  const dmPeer = convo.kind === "dm" ? others[0] ?? null : null;

  let titleNode: React.ReactNode;
  let placeholder: string;
  const memberCount = data.members.length;

  if (convo.kind === "channel_project") {
    const nm = project?.name ?? convo.title ?? "Channel";
    titleNode = (
      <>
        <span className="ch-ic">
          <Icon name="hash" />
        </span>
        <span className="tt">
          <span className="nm">
            <span className="hash">#</span>
            {nm}
          </span>
          <span className="sub">Project channel · {memberCount} member{memberCount === 1 ? "" : "s"}</span>
        </span>
      </>
    );
    placeholder = `Message #${nm}`;
  } else if (convo.kind === "channel_department") {
    const nm = dept?.name ?? convo.title ?? "Channel";
    titleNode = (
      <>
        <span className="dept">
          <span className="sw" style={{ background: dept?.color ?? "var(--blue-500)" }} />
          {nm}
        </span>
        <span className="tt">
          <span className="sub">Department channel · {memberCount} member{memberCount === 1 ? "" : "s"}</span>
        </span>
      </>
    );
    placeholder = `Message #${nm}`;
  } else if (convo.kind === "dm") {
    const nm = dmPeer?.full_name || dmPeer?.email?.split("@")[0] || "Direct message";
    titleNode = (
      <>
        <span className="avatar sm" style={{ background: dmPeer?.avatar_color ?? "var(--slate-500)" }}>
          {initials(dmPeer?.full_name, dmPeer?.email)}
        </span>
        <span className="tt">
          <span className="nm">{nm}</span>
          <span className="sub">Direct message</span>
        </span>
      </>
    );
    placeholder = `Message ${nm.split(" ")[0]}`;
  } else {
    const nm = convo.title || others.map((p) => p.full_name?.split(" ")[0] || p.email.split("@")[0]).join(", ");
    titleNode = (
      <>
        <span className="grp-stack">
          {others.slice(0, 3).map((p) => (
            <span key={p.id} className="avatar sm" style={{ background: p.avatar_color }}>
              {initials(p.full_name, p.email)}
            </span>
          ))}
        </span>
        <span className="tt">
          <span className="nm">{nm}</span>
          <span className="sub">Group · {memberCount} member{memberCount === 1 ? "" : "s"}</span>
        </span>
      </>
    );
    placeholder = `Message ${convo.title || "group"}`;
  }

  const isChannel = convo.kind === "channel_project" || convo.kind === "channel_department";
  const ddLabel = isChannel ? "channel" : convo.kind === "group" ? "group" : "";
  const muteLabel = ddLabel ? `Mute ${ddLabel}` : "Mute";
  const secondOpt = convo.kind === "dm" ? { icon: "user", label: "View profile" } : { icon: "users", label: "Members" };

  const list = buildList(msgs);

  // Live typing label: one name → "Name is typing…", two → "A and B are typing…",
  // more → "Several people are typing…". A single typer also gets an avatar.
  let typingLabel: string | null = null;
  let typingInitials: string | undefined;
  let typingColor: string | undefined;
  if (typers.length === 1) {
    typingLabel = `${typers[0].name} is typing…`;
    const tp = profilesById.get(typers[0].id);
    typingInitials = initials(tp?.full_name, tp?.email);
    typingColor = tp?.avatar_color;
  } else if (typers.length === 2) {
    typingLabel = `${typers[0].name} and ${typers[1].name} are typing…`;
  } else if (typers.length > 2) {
    typingLabel = "Several people are typing…";
  }

  function startCall() {
    window.dispatchEvent(new CustomEvent("orbit:start-meeting", { detail: { conversationId } }));
  }

  // Open the schedule composer pre-linked to this conversation, so invitees get a meeting tied here.
  function scheduleMeeting() {
    window.dispatchEvent(new CustomEvent("orbit:schedule-meeting", { detail: { conversationId } }));
  }

  function togglePin() {
    if (isPinned(conversationId)) unpin(conversationId);
    else pin(conversationId);
  }
  const pinned = isPinned(conversationId);
  const pinLabel = pinned ? "Unpin from screen" : "Pin to screen";

  // Compact-titlebar bits for the floating (pinned-window) variant.
  const floatingName = isChannel
    ? project?.name ?? dept?.name ?? convo.title ?? "Channel"
    : convo.kind === "dm"
      ? dmPeer?.full_name || dmPeer?.email?.split("@")[0] || "Direct message"
      : convo.title || others.map((p) => p.full_name?.split(" ")[0] || p.email.split("@")[0]).join(", ") || "Group";
  const floatingLeadProfile = convo.kind === "dm" ? dmPeer : others[0] ?? null;
  const floatingLead = isChannel ? (
    <span className="avatar sm" style={{ background: dept?.color ?? "var(--accent)" }}>
      <Icon name="hash" />
    </span>
  ) : floatingLeadProfile ? (
    <span className="avatar sm" style={{ background: floatingLeadProfile.avatar_color }}>
      {initials(floatingLeadProfile.full_name, floatingLeadProfile.email)}
    </span>
  ) : (
    <span className="avatar sm" style={{ background: "var(--slate-500)" }}>
      <Icon name="message-square" />
    </span>
  );

  return (
    <section className={`scr-conv${variant === "floating" ? " scr-conv-floating" : ""}`}>
      {/* header — compact window titlebar when floating, full bar otherwise */}
      {variant === "floating" ? (
        <header className="scr-pin-titlebar">
          <button className="scr-pin-tb-main" type="button" onClick={onExpand} aria-label="Open full conversation" title={floatingName}>
            {floatingLead}
            <span className="scr-pin-tb-name">{floatingName}</span>
          </button>
          <div className="scr-pin-tb-actions">
            <button className="btn icon btn-ghost sm" type="button" aria-label="Open full conversation" onClick={onExpand}>
              <Icon name="square-arrow-out-up-right" />
            </button>
            <button className="btn icon btn-ghost sm" type="button" aria-label="Minimize" onClick={onMinimize}>
              <Icon name="minimize-2" />
            </button>
            <button className="btn icon btn-ghost sm" type="button" aria-label="Close" onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>
        </header>
      ) : (
        <header className="scr-conv-head">
          <div className="scr-conv-title">{titleNode}</div>
          <div className="scr-conv-actions">
            <div className="scr-presence">
              {memberProfiles.slice(0, 4).map((p) => (
                <span className="pres" key={p.id}>
                  <span className="avatar xs" style={{ background: p.avatar_color }}>
                    {initials(p.full_name, p.email)}
                  </span>
                  <span className="dot" />
                </span>
              ))}
              {memberProfiles.length > 4 ? <span className="pres-more">+{memberProfiles.length - 4}</span> : null}
            </div>
            <button
              className={`btn icon btn-ghost${pinned ? " on" : ""}`}
              type="button"
              aria-label={pinLabel}
              title={pinLabel}
              onClick={togglePin}
            >
              <Icon name={pinned ? "pin-off" : "pin"} />
            </button>
            <button className="btn btn-secondary sm" type="button" onClick={startCall}>
              <Icon name="video" />
              Start call
            </button>
            <div className={`scr-dd${ddOpen ? " open" : ""}`} ref={ddRef} data-dd>
              <button
                className="btn icon btn-ghost"
                data-dd-trigger
                aria-label="More"
                type="button"
                onClick={() => setDdOpen((o) => !o)}
              >
                <Icon name="more-horizontal" />
              </button>
              <div className="scr-dd-menu">
                <div
                  className="scr-dd-opt"
                  onClick={() => {
                    togglePin();
                    setDdOpen(false);
                  }}
                >
                  <Icon name={pinned ? "pin-off" : "pin"} />
                  {pinLabel}
                </div>
                <div
                  className="scr-dd-opt"
                  onClick={() => {
                    scheduleMeeting();
                    setDdOpen(false);
                  }}
                >
                  <Icon name="calendar-plus" />
                  Schedule meeting
                </div>
                <div className="scr-dd-opt">
                  <Icon name="bell-off" />
                  {muteLabel}
                </div>
                <div className="scr-dd-opt">
                  <Icon name={secondOpt.icon} />
                  {secondOpt.label}
                </div>
                <div className="scr-dd-opt">
                  <Icon name="paperclip" />
                  Files
                </div>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* message list */}
      {msgs.length === 0 ? (
        <EmptyConversation title={convo.title ?? dept?.name ?? undefined} />
      ) : (
        <div className="scr-conv-list" ref={listRef}>
          <div className="grow" />
          {list.map((item) =>
            item.kind === "day" ? (
              <div className="scr-day" key={item.key}>
                <span className="pill">{item.label}</span>
              </div>
            ) : (
              <MessageGroup
                key={item.key}
                messages={item.messages}
                profilesById={profilesById}
                myId={data.myId}
                conversationId={conversationId}
                onReply={setReplyTarget}
              />
            ),
          )}
          {/* In-channel "call started" strip — renders only when a live huddle exists here. */}
          <CallBanner conversationId={conversationId} />
        </div>
      )}

      {/* typing indicator — live presence */}
      <TypingIndicator label={typingLabel} initials={typingInitials} color={typingColor} />

      {/* reply target bar + composer */}
      <Composer
        conversationId={conversationId}
        members={mentionTargets}
        placeholder={placeholder}
        messageCount={msgs.length}
        onTyping={notifyTyping}
        replyTo={
          replyTarget
            ? {
                id: replyTarget.id,
                author:
                  replyTarget.author?.full_name ||
                  replyTarget.author?.email?.split("@")[0] ||
                  "Unknown",
                body: replyTarget.body,
              }
            : null
        }
        onClearReply={() => setReplyTarget(null)}
        profilesById={profilesById}
      />
    </section>
  );
}
