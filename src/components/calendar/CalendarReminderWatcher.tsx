"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { useCalendar } from "@/hooks/queries";
import { useFireReminder } from "@/hooks/mutations";
import type { CalEvent, CalKind } from "@/lib/calendar";
import { fmtTime, kindIcon, kindLabel } from "@/lib/calendar";
import "@/styles/screens/calendar-reminders.css";

const MEETING_DEFAULT_OFFSET = 5; // meetings remind 5 min before by default
const FIRE_WINDOW_MS = 30 * 60_000; // don't fire reminders whose moment passed >30 min ago
const STORE_KEY = "silk-fired-reminders";

type Toast = {
  id: string; // `${eventId}:${offset}`
  kind: CalKind;
  title: string;
  start: number; // ms
  meetingId?: string;
};

/* Global, mounted in the app shell. Watches upcoming meetings + calendar_event reminders/
 * focus blocks and, when a reminder's moment arrives, raises a pre-event toast (with a live
 * countdown + Join/Snooze/Dismiss) and persists it into the notification bell via
 * fire_reminder(). Fires once per (event, offset) — deduped in localStorage across reloads. */
export default function CalendarReminderWatcher() {
  const events = useCalendar().data?.events ?? [];
  const fire = useFireReminder();
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const [, force] = React.useState(0); // 1s tick to refresh countdowns
  const firedRef = React.useRef<Set<string>>(loadFired());

  // countdown re-render
  React.useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // poll for due reminders
  React.useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const ev of events) {
        if (ev.kind === "deadline") continue; // deadlines are all-day, no timed reminder
        const offsets = ev.kind === "meeting" ? [MEETING_DEFAULT_OFFSET] : ev.reminderOffsets ?? [];
        for (const off of offsets) {
          const key = `${ev.id}:${off}`;
          if (firedRef.current.has(key)) continue;
          const fireAt = ev.start.getTime() - off * 60_000;
          if (now >= fireAt && now - fireAt < FIRE_WINDOW_MS && now < ev.start.getTime() + 60_000) {
            firedRef.current.add(key);
            persistFired(firedRef.current);
            raise(ev);
            fire.mutate({
              title: ev.title,
              body: `${kindLabel(ev.kind)} · ${ev.title} at ${fmtTime(ev.start)}`,
              scopeId: ev.meetingId ?? ev.calendarEventId ?? null,
            });
          }
        }
      }
    };
    check();
    const t = setInterval(check, 15_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  const raise = (ev: CalEvent) => {
    const id = `${ev.id}:${Date.now()}`;
    setToasts((ts) => [...ts, { id, kind: ev.kind, title: ev.title, start: ev.start.getTime(), meetingId: ev.meetingId }]);
  };
  const dismiss = (id: string) => setToasts((ts) => ts.filter((t) => t.id !== id));
  const snooze = (t: Toast) => {
    dismiss(t.id);
    window.setTimeout(() => setToasts((ts) => [...ts, { ...t, id: `${t.id}:s` }]), 5 * 60_000);
  };
  const join = (t: Toast) => {
    if (t.meetingId) window.dispatchEvent(new CustomEvent("orbit:join-meeting", { detail: { meetingId: t.meetingId } }));
    dismiss(t.id);
  };

  if (toasts.length === 0) return null;

  return (
    <div className="scr-cal cal-toast-stack">
      {toasts.map((t) => {
        const mins = Math.round((t.start - Date.now()) / 60_000);
        const cd = mins > 0 ? `${mins} min` : mins === 0 ? "now" : "started";
        return (
          <div key={t.id} className={`toast evt-${t.kind}`}>
            <div className="tst-head">
              <span className="tst-ic">
                <Icon name={kindIcon(t.kind)} />
              </span>
              <div className="tst-main">
                <div className="tst-kicker">{kindLabel(t.kind)} reminder</div>
                <div className="tst-row">
                  <span className="tst-title">{t.title}</span>
                  <span className="cd">
                    <Icon name="clock" />
                    {cd}
                  </span>
                </div>
                <div className="tst-when">{fmtTime(new Date(t.start))}</div>
              </div>
              <button className="tst-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="tst-acts">
              {t.kind === "meeting" && (
                <button className="btn join-evt" onClick={() => join(t)}>
                  <Icon name="video" />
                  Join
                </button>
              )}
              <button className="btn" onClick={() => snooze(t)}>
                Snooze 5 min
              </button>
              <span className="grow" />
              <button className="btn" onClick={() => dismiss(t.id)}>
                Dismiss
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function loadFired(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}
function persistFired(s: Set<string>) {
  try {
    // keep it from growing unbounded
    const arr = [...s].slice(-200);
    window.localStorage.setItem(STORE_KEY, JSON.stringify(arr));
  } catch {
    /* ignore */
  }
}
