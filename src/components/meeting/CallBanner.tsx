"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useLiveMeetingForConversation, useMeeting } from "@/hooks/queries";

/* In-channel "<name> started a call" accent strip. Ported from the design bundle's
 * .ms-callbar (Orbit Start & Schedule Meeting.html). Rendered inside ConversationPane's
 * message list; appears only when a live huddle exists for this conversation. Join
 * dispatches the global join flow ('orbit:join-meeting'), which MeetingController owns.
 * (The quiet ended / "Call back" variant ships too, used when no live meeting exists
 * but a recent one ended — kept minimal: we show the live strip when a meeting is live.) */

function startedAgo(iso: string | null): string {
  if (!iso) return "just now";
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `started ${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return `started ${hrs} hr ago`;
}

export default function CallBanner({ conversationId }: { conversationId: string }) {
  const { data: meeting } = useLiveMeetingForConversation(conversationId);
  const { data: detail } = useMeeting(meeting?.id ?? "");

  if (!meeting) return null;

  const admitted = detail?.admitted ?? [];
  const host = admitted.find((p) => p.role === "host")?.profile ?? admitted[0]?.profile ?? null;
  const hostName = host?.full_name || host?.email?.split("@")[0] || "Someone";

  const join = () => {
    window.dispatchEvent(new CustomEvent("orbit:join-meeting", { detail: { meetingId: meeting.id } }));
  };

  return (
    <div className="scr-ms">
      <div className="ms-callbar" role="status">
        <span className="vic">
          <Icon name="video" />
          <span className="live" />
        </span>
        <div className="ct">
          <div className="ttl">
            <b>{hostName}</b> started a call
          </div>
          <div className="sub">
            <span className="who">
              <span className="avatar-stack">
                {admitted.slice(0, 3).map((p) => (
                  <span key={p.id} className="avatar xs" style={{ background: p.profile?.avatar_color ?? "var(--slate-500)" }}>
                    {initials(p.profile?.full_name, p.profile?.email)}
                  </span>
                ))}
              </span>
              <span className="here">{admitted.length} here</span>
            </span>
            <span style={{ color: "var(--fg-soft)" }}>·</span>
            <span>{startedAgo(meeting.started_at)}</span>
          </div>
        </div>
        <div className="right">
          <button className="btn sm btn-primary" onClick={join}>
            <Icon name="video" />
            Join
          </button>
        </div>
      </div>
    </div>
  );
}
