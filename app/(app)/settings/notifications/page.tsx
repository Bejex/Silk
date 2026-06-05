"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { useMe, useOrg, useNotificationPrefs } from "@/hooks/queries";
import { useSetNotificationPref, useSetNotificationPause } from "@/hooks/mutations";
import { initials } from "@/lib/format";
import type { Database } from "@/lib/database.types";
import "@/styles/screens/notify.css";
import "@/styles/screens/notifyprefs.css";

/* Orbit — Notification preferences. Ported from the design bundle's
 * "Orbit Notification Preferences.html" + orbit-notifprefs.js. The 8 event types
 * mirror the notification_type enum and reuse the .n-type badge colors. Each
 * switch persists to notification_preference; the pause/snooze card persists to
 * notification_setting. Absence of a pref row = channel ON. */

type NotifType = Database["public"]["Enums"]["notification_type"];
type Channel = Database["public"]["Enums"]["notification_channel"];

const TYPES: { type: NotifType; icon: string; title: string; desc: string; lockInApp?: boolean }[] = [
  { type: "handoff", icon: "arrow-right-left", title: "Hand-off requested", desc: "Someone routes work to a department you own" },
  { type: "approved", icon: "check", title: "Hand-off approved", desc: "A hand-off you sent is accepted downstream" },
  { type: "rejected", icon: "x", title: "Hand-off rejected", desc: "A hand-off is turned back to you with a reason" },
  { type: "changes", icon: "rotate-ccw", title: "Changes requested", desc: "A reviewer asks for edits on your work" },
  { type: "assigned", icon: "user-plus", title: "Task assigned", desc: "A task is handed to you to own" },
  { type: "reassigned", icon: "users", title: "Task reassigned", desc: "A task moves to or away from you" },
  {
    type: "blocked",
    icon: "lock",
    title: "Task blocked by a gate",
    desc: "Work you own stalls on a gate you're responsible for — in-app stays on",
    lockInApp: true,
  },
  { type: "mention", icon: "at-sign", title: "Mention", desc: "Someone @mentions you in a comment" },
];

const TABS = ["General", "Notifications", "Instance"];

function fmtTime(iso: string): string {
  const d = new Date(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${String(m).padStart(2, "0")} ${ap}`;
}
function tomorrowAt9(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}
function nextMondayAt9(): string {
  const d = new Date();
  const add = ((1 - d.getDay() + 7) % 7) || 7;
  d.setDate(d.getDate() + add);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

export default function NotificationPreferencesPage() {
  const { theme, toggle } = useTheme();
  const me = useMe().data?.profile ?? null;
  const orgId = useOrg().data?.id ?? null;
  const { data } = useNotificationPrefs();
  const setPref = useSetNotificationPref();
  const setPause = useSetNotificationPause();

  // Local mirror of server state for instant feedback; hydrate once from the query.
  const [matrix, setMatrix] = useState<Record<string, boolean>>({});
  const [paused, setPaused] = useState(false);
  const [snoozeLabel, setSnoozeLabel] = useState<string | null>(null);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [tab, setTab] = useState("Notifications");
  const hydrated = useRef(false);

  useEffect(() => {
    if (!data || hydrated.current) return;
    const m: Record<string, boolean> = {};
    for (const p of data.prefs) m[`${p.type}:${p.channel}`] = p.enabled;
    setMatrix(m);
    const s = data.setting;
    const isPaused = !!s && (s.paused || (s.snooze_until ? new Date(s.snooze_until) > new Date() : false));
    setPaused(isPaused);
    setSnoozeLabel(s?.snooze_until && new Date(s.snooze_until) > new Date() ? `until ${fmtTime(s.snooze_until)}` : null);
    hydrated.current = true;
  }, [data]);

  // Close the snooze menu on any outside click.
  useEffect(() => {
    if (!snoozeOpen) return;
    const close = () => setSnoozeOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [snoozeOpen]);

  const isOn = (type: NotifType, channel: Channel) => matrix[`${type}:${channel}`] ?? true;

  const toggleCell = (type: NotifType, channel: Channel, lockInApp?: boolean) => {
    if (paused) return; // matrix is inert while paused (mirrors the design)
    if (lockInApp && channel === "in_app") return; // required — cannot be silenced
    const next = !isOn(type, channel);
    setMatrix((m) => ({ ...m, [`${type}:${channel}`]: next }));
    setPref.mutate({ orgId: orgId ?? undefined, type, channel, enabled: next });
  };

  const applyPause = (next: boolean, label: string | null, snoozeUntil: string | null) => {
    setPaused(next);
    setSnoozeLabel(label);
    setPause.mutate({ orgId: orgId ?? undefined, paused: next, snoozeUntil });
  };

  const initialsText = me ? initials(me.full_name, me.email) : "··";

  return (
    <>
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "var(--t-h2)", fontWeight: "var(--w-bold)", letterSpacing: "-0.02em", color: "var(--fg)" }}>
            Workspace
          </span>
          <span
            style={{
              fontSize: "var(--t-micro)",
              fontWeight: "var(--w-semibold)",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "var(--accent-text)",
              background: "var(--accent-tint)",
              border: "1px solid var(--accent-tint-bd)",
              padding: "3px 8px",
              borderRadius: "var(--r-full)",
            }}
          >
            Admin
          </span>
        </div>
        <div className="spacer" />
        <button className="icon-btn" onClick={toggle} aria-label="Toggle theme">
          <Icon name={theme === "dark" ? "sun" : "moon-star"} />
        </button>
        <span className="avatar sm" style={{ background: me?.avatar_color ?? "var(--indigo-500)" }}>
          {initialsText}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div className={`scr-np${paused ? " is-paused" : ""}`} data-screen-label="Notification preferences">
            {/* settings tab strip (visual; only Notifications is live) */}
            <div className="settings-tabs">
              <div className="seg" role="tablist" aria-label="Workspace settings sections">
                {TABS.map((t) =>
                  t === "General" ? (
                    <Link key={t} href="/settings" className={t === tab ? "active" : ""}>
                      {t}
                    </Link>
                  ) : (
                    <button
                      key={t}
                      className={t === tab ? "active" : ""}
                      aria-selected={t === tab}
                      onClick={() => setTab(t)}
                    >
                      {t}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="np-head">
              <h1 className="np-title">Notifications</h1>
              <p className="np-sub">Choose what reaches you, and how.</p>
            </div>

            {/* pause all */}
            <div className={`pausecard${paused ? " paused" : ""}`}>
              <span className="pause-ic">
                <Icon name="bell-off" />
              </span>
              <div className="pause-body">
                <div className="pause-t">Pause all notifications</div>
                <div className="pause-s">
                  Mute every channel at once. Urgent hand-off requests still appear in your in-app inbox so
                  nothing stalls.
                </div>

                {/* snooze affordance (hidden while paused) */}
                <div className={`snooze${snoozeOpen ? " open" : ""}`} style={{ display: paused ? "none" : undefined }}>
                  <button
                    className="snz-trigger"
                    aria-haspopup="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSnoozeOpen((v) => !v);
                    }}
                  >
                    <Icon name="alarm-clock" />
                    Snooze until…
                    <Icon name="chevron-down" className="chev" />
                  </button>
                  <div className="snz-menu" role="menu" onClick={(e) => e.stopPropagation()}>
                    <div className="mlabel">Resume notifications</div>
                    <div className="snz-opt" role="menuitem" onClick={() => { setSnoozeOpen(false); applyPause(true, "until tomorrow, 9:00 AM", tomorrowAt9()); }}>
                      <Icon name="sunset" />
                      Today
                      <span className="when">tomorrow, 9:00 AM</span>
                    </div>
                    <div className="snz-opt" role="menuitem" onClick={() => { setSnoozeOpen(false); applyPause(true, "until Monday, 9:00 AM", nextMondayAt9()); }}>
                      <Icon name="calendar-days" />
                      This week
                      <span className="when">Mon, 9:00 AM</span>
                    </div>
                    <div className="snz-opt" role="menuitem" onClick={() => { setSnoozeOpen(false); applyPause(true, null, null); }}>
                      <Icon name="calendar-clock" />
                      Custom…
                      <span className="when">pick a time</span>
                    </div>
                  </div>
                </div>

                {/* active snooze chip (shown while snoozed) */}
                <div className="snz-active" style={{ display: paused && snoozeLabel ? "flex" : "none" }}>
                  <span className="pill">
                    <Icon name="alarm-clock" />
                    Snoozed <span className="snz-when">{snoozeLabel}</span>
                  </span>
                  <button className="resume" onClick={() => applyPause(false, null, null)}>
                    Resume now
                  </button>
                </div>
              </div>
              <button
                className={`switch${paused ? " on" : ""}`}
                role="switch"
                aria-checked={paused}
                aria-label="Pause all notifications"
                onClick={() => applyPause(!paused, null, null)}
              >
                <span className="knob" />
              </button>
            </div>

            {/* per-type list */}
            <div className="mx-sec-h">
              <span className="mx-sec-t">By event type</span>
              <span className="mx-sec-n">Off = both channels off</span>
            </div>

            <div className="matrix">
              <span className="mx-pausetag">
                <Icon name="bell-off" />
                All notifications are paused — these channels stay inactive until you resume.
              </span>

              <div className="mx-head">
                <div className="mx-corner">Event</div>
                <div className="mx-ch">
                  <Icon name="bell" />
                  <span className="cl">In-app</span>
                </div>
                <div className="mx-ch">
                  <Icon name="mail" />
                  <span className="cl">Email</span>
                </div>
              </div>

              {TYPES.map((t) => (
                <div className="mx-row" key={t.type}>
                  <div className="mx-ev">
                    <span className={`n-type ${t.type}`}>
                      <Icon name={t.icon} />
                    </span>
                    <div className="ev-txt">
                      <div className="ev-t">
                        {t.title}
                        {t.lockInApp && (
                          <span className="lock-tag">
                            <Icon name="lock" />
                            Required
                          </span>
                        )}
                      </div>
                      <div className="ev-s">{t.desc}</div>
                    </div>
                  </div>
                  <div className="mx-cell">
                    <button
                      className={`switch${isOn(t.type, "in_app") ? " on" : ""}${t.lockInApp ? " locked" : ""}`}
                      role="switch"
                      aria-checked={isOn(t.type, "in_app")}
                      aria-disabled={t.lockInApp || undefined}
                      title={t.lockInApp ? "Stays on — you own this gate" : undefined}
                      aria-label={`${t.title} — in-app`}
                      onClick={() => toggleCell(t.type, "in_app", t.lockInApp)}
                    >
                      <span className="knob" />
                    </button>
                  </div>
                  <div className="mx-cell">
                    <button
                      className={`switch${isOn(t.type, "email") ? " on" : ""}`}
                      role="switch"
                      aria-checked={isOn(t.type, "email")}
                      aria-label={`${t.title} — email`}
                      onClick={() => toggleCell(t.type, "email")}
                    >
                      <span className="knob" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mx-note">
              <Icon name="user-round" />
              <span>
                These preferences apply only to <b>your account</b>. Everyone manages their own notifications —
                changing them here won&apos;t affect your teammates. Changes save automatically.
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
