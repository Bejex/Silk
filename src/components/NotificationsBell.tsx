"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useNotifications } from "@/hooks/queries";
import { useActOnNotification, useMarkAllNotificationsRead, useMarkNotificationRead } from "@/hooks/mutations";
import { NotificationList } from "@/components/NotificationRow";
import "@/styles/screens/notify.css";

/* Top-bar bell + anchored popover (Orbit Notifications design). Reads the live
 * notification feed; the badge hides at zero. Closes on Escape / outside click. */
export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { data } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const act = useActOnNotification();

  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const onMarkRead = (id: string) => markRead.mutate(id);

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button
        className={`bell${open ? " active" : ""}`}
        aria-label="Notifications"
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="bell" />
        <span className="bell-badge" data-empty={unread ? "0" : "1"}>
          {unread}
        </span>
      </button>

      <div className={`npop${open ? " open" : ""}`} role="dialog" aria-label="Notifications">
        <div className="npop-head">
          <span className="t">Notifications</span>
          {unread > 0 && <span className="n">{unread}</span>}
          <span className="spacer" />
          <button className="mark-read" disabled={unread === 0} onClick={() => markAll.mutate()}>
            <Icon name="check-check" />
            Mark all read
          </button>
        </div>

        <div className="npop-body">
          {items.length ? (
            <NotificationList items={items} onMarkRead={onMarkRead} onAction={act} />
          ) : (
            <div className="npop-empty">
              <div className="empty">
                <div className="art">
                  <Icon name="check-check" />
                </div>
                <div className="et">You&apos;re all caught up</div>
                <div className="es">
                  No new notifications. New hand-offs, approvals, and mentions will show up here.
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="npop-foot">
          <Link href="/notifications" onClick={() => setOpen(false)}>
            <Icon name="arrow-down" />
            View all notifications
          </Link>
        </div>
      </div>
    </div>
  );
}
