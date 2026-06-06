import { createFileRoute } from "@tanstack/react-router"

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { NotificationsBell } from "@/components/NotificationsBell";
import { NotificationList } from "@/components/NotificationRow";
import { useMe, useNotifications } from "@/hooks/queries";
import { useActOnNotification, useMarkAllNotificationsRead, useMarkNotificationRead } from "@/hooks/mutations";
import { initials } from "@/lib/format";
import "@/styles/screens/notify.css";

function NotificationsPage() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data } = useNotifications();
  const me = useMe().data?.profile ?? null;
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const act = useActOnNotification();

  const items = data?.items ?? [];
  const unread = data?.unreadCount ?? 0;
  const filtered = filter === "unread" ? items.filter((n) => !n.read_at) : items;
  const onMarkRead = (id: string) => markRead.mutate(id);

  return (
    <>
      <header className="topbar">
        <div className="title">Notifications</div>
        <div className="spacer" />
        <div className="search" style={{ width: 240 }}>
          <Icon name="search" />
          Search
          <span className="k">⌘K</span>
        </div>
        <div className="tb-actions">
          <Link className="btn btn-secondary sm" to="/settings/notifications">
            <Icon name="settings" />
            Preferences
          </Link>
          <NotificationsBell />
          <span
            className="avatar sm"
            style={{ background: me?.avatar_color ?? "var(--accent)" }}
          >
            {me ? initials(me.full_name, me.email) : "DK"}
          </span>
        </div>
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="npage">
            <div className="np-head">
              <div>
                <div className="ttl">Notifications</div>
                <div className="sub">
                  Hand-offs, approvals, assignments, and mentions across your projects.
                </div>
              </div>
              <div className="right">
                <div className="seg">
                  <button
                    className={filter === "all" ? "active" : ""}
                    onClick={() => setFilter("all")}
                  >
                    All
                  </button>
                  <button
                    className={filter === "unread" ? "active" : ""}
                    onClick={() => setFilter("unread")}
                  >
                    Unread
                    {unread > 0 && <span className="pip">{unread}</span>}
                  </button>
                </div>
                <button
                  className="btn btn-secondary sm"
                  disabled={unread === 0}
                  onClick={() => markAll.mutate()}
                >
                  <Icon name="check-check" />
                  Mark all read
                </button>
              </div>
            </div>

            <div className="np-list">
              {filtered.length ? (
                <NotificationList items={filtered} onMarkRead={onMarkRead} onAction={act} />
              ) : (
                <div className="np-empty">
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
          </div>
        </div>
      </div>
    </>
  );
}

export const Route = createFileRoute("/_layout/notifications")({
  component: NotificationsPage,
})
