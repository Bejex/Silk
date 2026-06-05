"use client";

import { Fragment } from "react";
import { Icon } from "@/components/Icon";
import { initials, relativeTime } from "@/lib/format";

/* event-type config: badge class + lucide icon + uppercase kind label
 * (ported from the prototype's TYPE map in scripts/orbit-notify.js). */
export const NOTIFY_TYPES: Record<string, { cls: string; icon: string; kind: string }> = {
  handoff: { cls: "handoff", icon: "arrow-right-left", kind: "Hand-off" },
  approved: { cls: "approved", icon: "check", kind: "Approved" },
  rejected: { cls: "rejected", icon: "x", kind: "Rejected" },
  changes: { cls: "changes", icon: "rotate-ccw", kind: "Changes" },
  assigned: { cls: "assigned", icon: "user-plus", kind: "Assigned" },
  reassigned: { cls: "reassigned", icon: "users", kind: "Reassigned" },
  blocked: { cls: "blocked", icon: "lock", kind: "Blocked" },
  mention: { cls: "mention", icon: "at-sign", kind: "Mention" },
  reminder: { cls: "reminder", icon: "alarm-clock", kind: "Reminder" },
};

export type NotifItem = {
  id: string;
  type: string;
  body: string;
  action: boolean;
  read_at: string | null;
  created_at: string;
  scope: string | null;
  scope_id: string | null;
  actor: { full_name: string | null; email: string; avatar_color: string } | null;
  group: "today" | "earlier";
};

const GROUP_LABEL: Record<string, string> = { today: "Today", earlier: "Earlier" };

function NotificationRow({
  n,
  onMarkRead,
  onAction,
}: {
  n: NotifItem;
  onMarkRead: (id: string) => void;
  onAction?: (n: NotifItem, act: "accept" | "decline") => void;
}) {
  const t = NOTIFY_TYPES[n.type] ?? NOTIFY_TYPES.handoff;
  const unread = !n.read_at;
  const avatarBg = n.actor ? n.actor.avatar_color : "var(--slate-500)";
  const avatarText = n.actor ? initials(n.actor.full_name, n.actor.email) : "·";

  return (
    <div className={`nrow${unread ? " unread" : ""}`} onClick={() => onMarkRead(n.id)}>
      <div className="n-ava">
        <span className="avatar sm" style={{ background: avatarBg }}>
          {avatarText}
        </span>
        <span className={`n-type ${t.cls}`}>
          <Icon name={t.icon} />
        </span>
      </div>
      <div className="n-main">
        <div className="n-text">{n.body}</div>
        <div className="n-meta">
          <span className="n-time">{relativeTime(n.created_at)}</span>
          <span className="n-kind">{t.kind}</span>
        </div>
        {n.action && unread && onAction && (
          <div className="n-acts" onClick={(e) => e.stopPropagation()}>
            <button
              className="btn btn-primary sm"
              onClick={() => onAction(n, "accept")}
            >
              Accept
            </button>
            <button
              className="btn btn-secondary sm"
              onClick={() => onAction(n, "decline")}
            >
              Decline
            </button>
          </div>
        )}
      </div>
      <span className="n-dot" />
    </div>
  );
}

/* Grouped list (Today / Earlier headers) shared by the popover and the page. */
export function NotificationList({
  items,
  onMarkRead,
  onAction,
}: {
  items: NotifItem[];
  onMarkRead: (id: string) => void;
  onAction?: (n: NotifItem, act: "accept" | "decline") => void;
}) {
  let lastGroup: string | null = null;
  return (
    <>
      {items.map((n) => {
        const header =
          n.group !== lastGroup ? ((lastGroup = n.group), GROUP_LABEL[n.group]) : null;
        return (
          <Fragment key={n.id}>
            {header && <div className="ngroup">{header}</div>}
            <NotificationRow n={n} onMarkRead={onMarkRead} onAction={onAction} />
          </Fragment>
        );
      })}
    </>
  );
}
