"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import type { CalEvent } from "@/lib/calendar";
import {
  fmtTime,
  isToday,
  monthGridDays,
  sameDay,
} from "@/lib/calendar";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CELL_CAP = 3;

/* Month grid (6×7). Renders the focus month's cells with color-coded event pills
 * (meeting/focus/reminder) + amber due-date markers, a "+N more" overflow, today
 * highlight, out-of-month + weekend styling, and click-to-create on an empty cell. */
export function MonthView({
  focusDate,
  events,
  onSelectEvent,
  onCreate,
  onOpenDay,
}: {
  focusDate: Date;
  events: CalEvent[];
  onSelectEvent: (ev: CalEvent, anchor: HTMLElement) => void;
  onCreate: (date: Date, anchor: HTMLElement) => void;
  onOpenDay: (date: Date, dayEvents: CalEvent[], anchor: HTMLElement) => void;
}) {
  const days = React.useMemo(() => monthGridDays(focusDate), [focusDate]);
  const month = focusDate.getMonth();

  // Group events by day (timed first by start, then all-day deadlines).
  const byDay = React.useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    for (const ev of events) {
      const k = dayKey(ev.start);
      const arr = m.get(k) ?? [];
      arr.push(ev);
      m.set(k, arr);
    }
    for (const arr of m.values()) {
      arr.sort((a, b) => {
        if (a.allDay !== b.allDay) return a.allDay ? 1 : -1;
        return a.start.getTime() - b.start.getTime();
      });
    }
    return m;
  }, [events]);

  return (
    <div className="scr-cal-month">
      <div className="cal-weekhead">
        {WEEKDAYS.map((d, i) => (
          <div key={d} className={`cal-wk${i >= 5 ? " we" : ""}`}>
            {d}
          </div>
        ))}
      </div>
      <div className="cal-grid">
        {days.map((day) => {
          const out = day.getMonth() !== month;
          const weekend = day.getDay() === 0 || day.getDay() === 6;
          const today = isToday(day);
          const list = byDay.get(dayKey(day)) ?? [];
          const shown = list.slice(0, CELL_CAP);
          const overflow = list.length - shown.length;
          return (
            <div
              key={day.toISOString()}
              className={`cal-cell${out ? " out" : ""}${weekend ? " we" : ""}${today ? " today" : ""}`}
              onClick={(e) => {
                if (out) return;
                if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("cal-events")) {
                  onCreate(atNoon(day), e.currentTarget);
                }
              }}
            >
              <div className="cal-cellhead">
                <span className="dnum">{day.getDate()}</span>
                {!out && (
                  <button
                    className="cal-add"
                    aria-label="Add event"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCreate(atNoon(day), e.currentTarget);
                    }}
                  >
                    <Icon name="plus" />
                  </button>
                )}
              </div>
              <div className="cal-events">
                {shown.map((ev) =>
                  ev.kind === "deadline" ? (
                    <button
                      key={ev.id}
                      className="cal-due"
                      title={ev.title}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(ev, e.currentTarget);
                      }}
                    >
                      <span className="flag" />
                      <span className="tt">{ev.title}</span>
                    </button>
                  ) : (
                    <button
                      key={ev.id}
                      className={`cal-pill ${ev.kind}`}
                      title={ev.title}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectEvent(ev, e.currentTarget);
                      }}
                    >
                      <span className="tm">{fmtTime(ev.start)}</span>
                      <span className="tt">{ev.title}</span>
                    </button>
                  ),
                )}
                {overflow > 0 && (
                  <button
                    className="cal-more"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDay(day, list, e.currentTarget);
                    }}
                  >
                    +{overflow} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// Default a month-cell create to noon so it lands mid-day in the time grid.
function atNoon(d: Date): Date {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  return x;
}

export { sameDay };
