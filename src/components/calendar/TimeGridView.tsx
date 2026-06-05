"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import type { CalEvent } from "@/lib/calendar";
import { fmtTime, isToday, sameDay, startOfDay, weekDays } from "@/lib/calendar";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const H0 = 5; // band start (05:00) — matches --h0
const H1 = 23; // band end (23:00) — matches --h1

export type BusyBlock = { profileId: string; start: Date; end: Date; color: string };

/* Week (7 cols) / Day (1 col) time-grid. Events are absolutely positioned inside their
 * day column via --s/--e (abs hours) and split into overlap lanes via --col/--cols-n.
 * A current-time line tracks today; deadlines sit in the frozen all-day lane; teammates'
 * busy blocks (availability overlay) render hatched behind own events. Click/drag an empty
 * column to create a focus block; drop a tray task to schedule it. */
export function TimeGridView({
  focusDate,
  days,
  events,
  busy = [],
  freeStrong = null,
  onSelectEvent,
  onCreate,
  onDropTask,
}: {
  focusDate: Date;
  days: 1 | 7;
  events: CalEvent[];
  busy?: BusyBlock[];
  freeStrong?: { dayIndex: number; start: number; end: number } | null;
  onSelectEvent: (ev: CalEvent, anchor: HTMLElement) => void;
  onCreate: (start: Date, end: Date | null, anchor: HTMLElement) => void;
  onDropTask: (taskId: string, start: Date) => void;
}) {
  const dayList = React.useMemo(
    () => (days === 7 ? weekDays(focusDate) : [startOfDay(focusDate)]),
    [focusDate, days],
  );
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = React.useState(false);
  const [dropDay, setDropDay] = React.useState<number | null>(null);
  const [drag, setDrag] = React.useState<{ dayIndex: number; s: number; e: number } | null>(null);

  // live "now" in absolute hours, refreshed each minute
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const nowAbs = now.getHours() + now.getMinutes() / 60;
  const todayIndex = dayList.findIndex((d) => isToday(d));

  const hours = React.useMemo(() => {
    const arr: number[] = [];
    for (let h = H0; h <= H1; h++) arr.push(h);
    return arr;
  }, []);

  const boardStyle = {
    "--cols": days,
    "--today-i": todayIndex,
    "--now": nowAbs,
  } as React.CSSProperties;

  // Convert a pointer Y within a column to a snapped (15-min) absolute hour.
  function yToHour(colEl: HTMLElement, clientY: number): number {
    const rect = colEl.getBoundingClientRect();
    const hourH = rect.height / (H1 - H0);
    const raw = H0 + (clientY - rect.top) / hourH;
    const snapped = Math.round(raw * 4) / 4;
    return Math.max(H0, Math.min(H1, snapped));
  }

  function hourToDate(day: Date, abs: number): Date {
    const d = new Date(day);
    d.setHours(Math.floor(abs), Math.round((abs % 1) * 60), 0, 0);
    return d;
  }

  return (
    <div
      ref={scrollRef}
      className={`cal-scroll${scrolled ? " is-scrolled" : ""}`}
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}
    >
      <div className={days === 1 ? "cal-board" : "cal-board"} style={boardStyle}>
        {/* row 1: corner + day headers */}
        <div className="cal-corner">{tzLabel()}</div>
        {dayList.map((day) => (
          <div
            key={`h-${day.toISOString()}`}
            className={`cal-dayhead${isToday(day) ? " is-today" : ""}`}
          >
            <span className="dow">{DOW[(day.getDay() + 6) % 7]}</span>
            <span className="dnum">{day.getDate()}</span>
          </div>
        ))}

        {/* row 2: all-day lane (deadlines) */}
        <div className="cal-allday-lab">All-day</div>
        {dayList.map((day) => {
          const due = events.filter((e) => e.kind === "deadline" && sameDay(e.start, day));
          return (
            <div key={`ad-${day.toISOString()}`} className="cal-allday">
              {due.map((ev) => (
                <button
                  key={ev.id}
                  className="cal-ad-due"
                  title={ev.title}
                  onClick={(e) => onSelectEvent(ev, e.currentTarget)}
                >
                  <Icon name="flag" />
                  {ev.taskKey && <span className="k">{ev.taskKey}</span>}
                  <span className="dt">{ev.title}</span>
                </button>
              ))}
            </div>
          );
        })}

        {/* row 3: gutter + columns */}
        <div className="cal-gutter">
          {hours.map((h) => (
            <div key={h} className="cal-hr">
              <span className="lab">{fmtHour(h)}</span>
            </div>
          ))}
          {todayIndex >= 0 && <span className="cal-now-time">{fmtTime(now)}</span>}
        </div>

        {dayList.map((day, di) => {
          const timed = events.filter(
            (e) => (e.kind === "meeting" || e.kind === "focus") && sameDay(e.start, day),
          );
          const laid = layout(timed);
          const dayBusy = busy.filter((b) => sameDay(b.start, day));
          const busyLaid = layoutBusy(dayBusy);
          const weekend = day.getDay() === 0 || day.getDay() === 6;
          return (
            <div
              key={`c-${day.toISOString()}`}
              className={`cal-col${isToday(day) ? " is-today" : ""}${weekend ? " is-weekend" : ""}${dropDay === di ? " is-drop" : ""}`}
              onClick={(e) => {
                // plain click on empty area → create a 1h focus block at that time
                if ((e.target as HTMLElement).closest(".cal-ev")) return;
                const abs = yToHour(e.currentTarget, e.clientY);
                onCreate(hourToDate(day, abs), hourToDate(day, Math.min(H1, abs + 1)), e.currentTarget);
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || (e.target as HTMLElement).closest(".cal-ev")) return;
                const abs = yToHour(e.currentTarget, e.clientY);
                setDrag({ dayIndex: di, s: abs, e: abs + 0.5 });
              }}
              onPointerMove={(e) => {
                if (!drag || drag.dayIndex !== di) return;
                const abs = yToHour(e.currentTarget, e.clientY);
                setDrag((d) => (d ? { ...d, e: Math.max(d.s + 0.25, abs) } : d));
              }}
              onPointerUp={(e) => {
                if (!drag || drag.dayIndex !== di) return;
                const { s, e: end } = drag;
                setDrag(null);
                // a real drag (>15min) creates the dragged range; a tap is handled by onClick
                if (end - s >= 0.5) {
                  onCreate(hourToDate(day, s), hourToDate(day, end), e.currentTarget);
                }
              }}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("application/x-silk-task")) {
                  e.preventDefault();
                  setDropDay(di);
                }
              }}
              onDragLeave={() => setDropDay((d) => (d === di ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                setDropDay(null);
                const taskId = e.dataTransfer.getData("application/x-silk-task");
                if (taskId) onCreate; // noop guard
                if (taskId) {
                  const abs = yToHour(e.currentTarget, e.clientY);
                  onDropTask(taskId, hourToDate(day, abs));
                }
              }}
            >
              {/* teammates' busy overlay (hatched, behind) */}
              {busyLaid.map((b, i) => (
                <div
                  key={`b-${i}`}
                  className="ev-busy"
                  style={
                    {
                      "--s": clamp(b.start),
                      "--e": clamp(b.end),
                      "--lane": b.lane,
                      "--lanes": b.lanes,
                      "--p": b.color,
                    } as React.CSSProperties
                  }
                />
              ))}

              {/* own events */}
              {laid.map((it) => {
                const ev = it.ev;
                const short = clamp(it.e) - clamp(it.s) <= 0.75;
                return (
                  <button
                    key={ev.id}
                    className={`cal-ev ${ev.kind}${short ? " is-sm" : ""}`}
                    style={
                      {
                        "--s": clamp(it.s),
                        "--e": clamp(it.e),
                        "--col": it.col,
                        "--cols-n": it.cols,
                      } as React.CSSProperties
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEvent(ev, e.currentTarget);
                    }}
                  >
                    <span className="ev-t">{ev.title}</span>
                    <span className="ev-time">{fmtTime(ev.start)}</span>
                    <span className="ev-foot">
                      {ev.kind === "meeting" ? (
                        <span className="ev-vid">
                          <Icon name="video" />
                        </span>
                      ) : ev.taskKey ? (
                        <span className="ev-key">{ev.taskKey}</span>
                      ) : null}
                    </span>
                  </button>
                );
              })}

              {/* find-a-time strong-free highlight */}
              {freeStrong && freeStrong.dayIndex === di && (
                <div
                  className="free-strong"
                  style={{ "--s": clamp(freeStrong.start), "--e": clamp(freeStrong.end) } as React.CSSProperties}
                >
                  <span className="fs-pill">
                    <Icon name="check" />
                    All free
                  </span>
                </div>
              )}

              {/* drag-select ghost */}
              {drag && drag.dayIndex === di && (
                <div
                  className="cal-ghost"
                  style={{ "--s": clamp(drag.s), "--e": clamp(drag.e) } as React.CSSProperties}
                >
                  <span className="gh-t">
                    <Icon name="target" />
                    New focus block
                  </span>
                  <span className="gh-time">
                    {fmtClock(drag.s)} – {fmtClock(drag.e)}
                  </span>
                </div>
              )}

              {/* now-line on today */}
              {isToday(day) && nowAbs >= H0 && nowAbs <= H1 && <div className="cal-now" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----- positioning helpers ----- */
type Laid = { ev: CalEvent; s: number; e: number; col: number; cols: number };

// abs hours for an event start/end within its day
function absHours(d: Date): number {
  return d.getHours() + d.getMinutes() / 60;
}
function clamp(h: number): number {
  return Math.max(H0, Math.min(H1, h));
}

// Greedy lane assignment so overlapping events sit side-by-side.
function layout(evs: CalEvent[]): Laid[] {
  const items = evs
    .map((ev) => ({ ev, s: absHours(ev.start), e: ev.end ? absHours(ev.end) : absHours(ev.start) + 0.5 }))
    .sort((a, b) => a.s - b.s || a.e - b.e);
  // cluster overlapping events, then assign columns within each cluster
  const out: Laid[] = [];
  let cluster: typeof items = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    if (!cluster.length) return;
    const lanes: number[] = []; // lane -> end time
    const assigned = cluster.map((it) => {
      let lane = lanes.findIndex((end) => end <= it.s);
      if (lane === -1) {
        lane = lanes.length;
        lanes.push(it.e);
      } else {
        lanes[lane] = it.e;
      }
      return { ...it, col: lane };
    });
    const cols = lanes.length;
    assigned.forEach((a) => out.push({ ...a, cols }));
    cluster = [];
    clusterEnd = -Infinity;
  };
  for (const it of items) {
    if (it.s >= clusterEnd && cluster.length) flush();
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  flush();
  return out;
}

type LaidBusy = { start: number; end: number; lane: number; lanes: number; color: string };
function layoutBusy(blocks: BusyBlock[]): LaidBusy[] {
  // one fixed lane per distinct person (consistent order), so 2–4 people read as parallel bands
  const people = [...new Set(blocks.map((b) => b.profileId))];
  const lanes = Math.max(people.length, 1);
  return blocks.map((b) => ({
    start: absHours(b.start),
    end: absHours(b.end),
    lane: people.indexOf(b.profileId),
    lanes,
    color: b.color,
  }));
}

function fmtHour(h: number): string {
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric" });
}
function fmtClock(abs: number): string {
  const d = new Date();
  d.setHours(Math.floor(abs), Math.round((abs % 1) * 60), 0, 0);
  return fmtTime(d);
}
function tzLabel(): string {
  try {
    const m = new Date().toLocaleTimeString(undefined, { timeZoneName: "short" }).split(" ").pop();
    return m ?? "";
  } catch {
    return "";
  }
}
