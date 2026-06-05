"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";

type ProfileLite = { id: string; full_name: string | null; email: string; avatar_color: string };

/* A collapsed pinned chat: a circular avatar (or hash/message lead for channels)
 * with an unread badge and a hover "×" to unpin. Clicking re-opens the window.
 * `missing` marks a pin whose conversation no longer resolves (left/deleted) — it
 * renders muted, and the user can dismiss it with the × like any other bubble. */
export default function PinnedBubble({
  name,
  peer,
  kind,
  unread,
  missing = false,
  onClick,
  onUnpin,
}: {
  name: string;
  peer: ProfileLite | null;
  kind: string;
  unread: number;
  missing?: boolean;
  onClick: () => void;
  onUnpin: () => void;
}) {
  const isChannel = kind === "channel_project" || kind === "channel_department";
  return (
    <div className={`scr-pin-bubble${missing ? " missing" : ""}`} title={name}>
      <button className="scr-pin-bubble-btn" type="button" aria-label={`Open ${name}`} onClick={onClick}>
        {missing ? (
          <span className="scr-pin-bubble-ch">
            <Icon name="circle-slash" />
          </span>
        ) : isChannel || !peer ? (
          <span className="scr-pin-bubble-ch">
            <Icon name={isChannel ? "hash" : "message-square"} />
          </span>
        ) : (
          <span className="avatar lg" style={{ background: peer.avatar_color }}>
            {initials(peer.full_name, peer.email)}
          </span>
        )}
        {unread > 0 ? <span className="scr-pin-badge">{unread > 99 ? "99+" : unread}</span> : null}
      </button>
      <button className="scr-pin-bubble-x" type="button" aria-label={`Unpin ${name}`} onClick={onUnpin}>
        <Icon name="x" size={12} />
      </button>
    </div>
  );
}
