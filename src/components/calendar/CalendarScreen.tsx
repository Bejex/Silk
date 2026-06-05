"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMe, useProfiles, useCalendar, useBusyIntervals, useSchedulableTasks } from "@/hooks/queries";
import { useCreateCalendarEvent } from "@/hooks/mutations";
import type { CalEvent, CalKind } from "@/lib/calendar";
import {
  addDays,
  addMonths,
  fmtMonthYear,
  fmtDayFull,
  fmtWeekRange,
  isToday,
  monthGridDays,
  sameDay,
  startOfDay,
  startOfWeek,
  weekDays,
} from "@/lib/calendar";
import { MonthView } from "./MonthView";
import { TimeGridView, type BusyBlock } from "./TimeGridView";
import { QuickCreatePopover } from "./QuickCreatePopover";
import { EventDetailPopover } from "./EventDetailPopover";
import { ScheduleTasksTray } from "./ScheduleTasksTray";
import { Popover } from "./Popover";
import "@/styles/screens/calendar.css";

type View = "month" | "week" | "day";

const SWATCH: Record<CalKind, string> = {
  meeting: "var(--accent)",
  focus: "var(--blue-500)",
  deadline: "var(--amber-500)",
  reminder: "var(--slate-500)",
};
const TYPE_LABEL: Record<CalKind, string> = {
  meeting: "Meetings",
  focus: "Focus blocks",
  deadline: "Due dates",
  reminder: "Reminders",
};
const PERSON_COLORS = ["var(--blue-600)", "var(--amber-600)", "var(--green-600)", "var(--indigo-600)", "var(--slate-500)"];
const MINI_DOW = ["M", "T", "W", "T", "F", "S", "S"];

type OverlayPerson = { id: string; name: string; color: string };

export function CalendarScreen() {
  const me = useMe().data?.profile ?? null;
  const profiles = useProfiles().data ?? [];
  const events = useCalendar().data?.events ?? [];
  const schedulable = useSchedulableTasks().data ?? [];
  const create = useCreateCalendarEvent();

  const [view, setView] = React.useState<View>("week");
  const [focusDate, setFocusDate] = React.useState(() => new Date());
  const [miniMonth, setMiniMonth] = React.useState(() => new Date());
  const [filters, setFilters] = React.useState<Record<CalKind, boolean>>({
    meeting: true,
    focus: true,
    deadline: true,
    reminder: true,
  });
  const [overlay, setOverlay] = React.useState<OverlayPerson[]>([]);
  const [pickerAnchor, setPickerAnchor] = React.useState<DOMRect | null>(null);
  const [selected, setSelected] = React.useState<{ ev: CalEvent; anchor: DOMRect } | null>(null);
  const [quick, setQuick] = React.useState<{ at: Date; anchor: DOMRect } | null>(null);
  const [dayPop, setDayPop] = React.useState<{ date: Date; list: CalEvent[]; anchor: DOMRect } | null>(null);
  const [trayOpen, setTrayOpen] = React.useState(true);

  // visible range (for the availability query)
  const range = React.useMemo(() => {
    if (view === "day") return { from: startOfDay(focusDate), to: addDays(startOfDay(focusDate), 1) };
    const start = startOfWeek(focusDate);
    return { from: start, to: addDays(start, 7) };
  }, [view, focusDate]);

  const overlayIds = overlay.map((p) => p.id);
  const busyRows = useBusyIntervals(overlayIds, range.from, range.to).data ?? [];
  const colorFor = React.useMemo(() => new Map(overlay.map((p) => [p.id, p.color])), [overlay]);
  const busyBlocks: BusyBlock[] = busyRows.map((b) => ({
    profileId: b.profileId,
    start: b.start,
    end: b.end,
    color: colorFor.get(b.profileId) ?? "var(--slate-500)",
  }));

  const shownEvents = events.filter((e) => filters[e.kind]);

  // ---- navigation ----
  const step = (dir: number) => {
    setFocusDate((d) => {
      const next = view === "month" ? addMonths(d, dir) : addDays(d, view === "week" ? dir * 7 : dir);
      setMiniMonth(new Date(next.getFullYear(), next.getMonth(), 1));
      return next;
    });
  };
  const goToday = () => {
    const t = new Date();
    setFocusDate(t);
    setMiniMonth(new Date(t.getFullYear(), t.getMonth(), 1));
  };
  const pickDate = (d: Date) => {
    setFocusDate(d);
  };

  const rangeTitle =
    view === "month" ? fmtMonthYear(focusDate) : view === "week" ? fmtWeekRange(focusDate) : fmtDayFull(focusDate);

  const openQuickAt = (at: Date, anchor: HTMLElement) => setQuick({ at, anchor: anchor.getBoundingClientRect() });
  const openDetail = (ev: CalEvent, anchor: HTMLElement) => setSelected({ ev, anchor: anchor.getBoundingClientRect() });

  // New button default time: today→next half hour; else 9:00 on focusDate
  const newDefault = () => {
    const base = new Date(focusDate);
    if (isToday(focusDate)) {
      const now = new Date();
      base.setHours(now.getHours(), now.getMinutes() < 30 ? 30 : 0, 0, 0);
      if (now.getMinutes() >= 30) base.setHours(now.getHours() + 1);
    } else {
      base.setHours(9, 0, 0, 0);
    }
    return base;
  };

  // drop a tray task → create a focus block at the dropped time
  const onDropTask = async (taskId: string, start: Date) => {
    const task = schedulable.find((t) => t.id === taskId);
    const end = new Date(start.getTime() + 60 * 60_000);
    await create.mutateAsync({
      kind: "focus",
      title: task?.title ?? "Focus block",
      taskId,
      start: start.toISOString(),
      end: end.toISOString(),
    });
  };

  const showTray = view !== "month" && trayOpen;

  return (
    <div className={`scr-cal${view === "day" ? " is-day" : ""}`}>
      <div className="cal-shell">
        {/* toolbar */}
        <div className="scr-cal-bar">
          <div className="bar-left">
            <button className="cal-today-btn" onClick={goToday}>
              <Icon name="calendar-check" />
              Today
            </button>
            <div className="cal-nav">
              <button aria-label="Previous" onClick={() => step(-1)}>
                <Icon name="chevron-left" />
              </button>
              <button aria-label="Next" onClick={() => step(1)}>
                <Icon name="chevron-right" />
              </button>
            </div>
            <div className="cal-range">{rangeTitle}</div>
          </div>
          <div className="bar-right">
            {view !== "month" && (
              <button
                className={`cal-today-btn${trayOpen ? "" : ""}`}
                onClick={() => setTrayOpen((o) => !o)}
                title="Tasks to schedule"
              >
                <Icon name="list-checks" />
                Tasks
              </button>
            )}
            <div className="seg">
              {(["month", "week", "day"] as View[]).map((v) => (
                <button key={v} className={view === v ? "active" : ""} onClick={() => setView(v)}>
                  {v[0].toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
            <button
              className="btn btn-primary"
              onClick={(e) => setQuick({ at: newDefault(), anchor: e.currentTarget.getBoundingClientRect() })}
            >
              <Icon name="plus" />
              New
            </button>
          </div>
        </div>

        {/* body: rail + main */}
        <div className="cal-body">
          <aside className="scr-cal-rail">
            {/* mini-month */}
            <div className="rail-sec">
              <div className="mini-head">
                <span className="mini-title">{fmtMonthYear(miniMonth)}</span>
                <div className="mini-nav">
                  <button aria-label="Previous month" onClick={() => setMiniMonth((m) => addMonths(m, -1))}>
                    <Icon name="chevron-left" />
                  </button>
                  <button aria-label="Next month" onClick={() => setMiniMonth((m) => addMonths(m, 1))}>
                    <Icon name="chevron-right" />
                  </button>
                </div>
              </div>
              <div className="mini-grid">
                {MINI_DOW.map((d, i) => (
                  <div key={i} className="mini-dow">
                    {d}
                  </div>
                ))}
                {monthGridDays(miniMonth).map((d) => {
                  const out = d.getMonth() !== miniMonth.getMonth();
                  const sel = sameDay(d, focusDate);
                  const inWeek = view === "week" && inSameWeek(d, focusDate);
                  const wkStart = inWeek && d.getDay() === 1;
                  const wkEnd = inWeek && d.getDay() === 0;
                  return (
                    <button
                      key={d.toISOString()}
                      className={`mini-d${out ? " out" : ""}${isToday(d) ? " today" : ""}${sel ? " sel" : ""}${
                        inWeek ? " inweek" : ""
                      }${wkStart ? " wk-s" : ""}${wkEnd ? " wk-e" : ""}`}
                      onClick={() => pickDate(d)}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Show filters */}
            <div className="rail-sec">
              <div className="rail-h">Show</div>
              {(Object.keys(TYPE_LABEL) as CalKind[]).map((k) => (
                <div key={k} className={`show-row${filters[k] ? "" : " off"}`}>
                  <span className="sw" style={{ background: SWATCH[k] }} />
                  <span className="lab">{TYPE_LABEL[k]}</span>
                  <button
                    className={`switch${filters[k] ? " on" : ""}`}
                    role="switch"
                    aria-checked={filters[k]}
                    aria-label={TYPE_LABEL[k]}
                    onClick={() => setFilters((f) => ({ ...f, [k]: !f[k] }))}
                  >
                    <span className="knob" />
                  </button>
                </div>
              ))}
            </div>

            {/* People overlay */}
            <div className="rail-sec">
              <div className="rail-h">
                People
                <span className="n">{overlay.length + 1}</span>
              </div>
              <div className="person">
                <span className="avatar sm" style={{ background: me?.avatar_color ?? "var(--accent)" }}>
                  {me ? initials(me.full_name, me.email) : "?"}
                </span>
                <span className="nm">{me?.full_name || "You"}</span>
                <span className="you">You</span>
              </div>
              {overlay.length > 0 && (
                <div className="people-chips">
                  {overlay.map((p) => (
                    <span className="chip" key={p.id}>
                      <span className="sw" style={{ background: p.color }} />
                      {p.name}
                      <button className="x" aria-label="Remove" onClick={() => setOverlay((o) => o.filter((x) => x.id !== p.id))}>
                        <Icon name="x" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="dd">
                <button className="dd-trigger" onClick={(e) => setPickerAnchor(e.currentTarget.getBoundingClientRect())}>
                  <Icon name="user-plus" className="ic" />
                  Add person…
                  <Icon name="chevron-down" className="chev" />
                </button>
              </div>
            </div>
          </aside>

          {/* main view + tray */}
          <div className="cal-main" style={showTray ? { display: "grid", gridTemplateColumns: "1fr 300px" } : undefined}>
            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              {view === "month" ? (
                <MonthView
                  focusDate={focusDate}
                  events={shownEvents}
                  onSelectEvent={openDetail}
                  onCreate={(date, anchor) => openQuickAt(date, anchor)}
                  onOpenDay={(date, list, anchor) =>
                    setDayPop({ date, list, anchor: anchor.getBoundingClientRect() })
                  }
                />
              ) : (
                <TimeGridView
                  focusDate={focusDate}
                  days={view === "week" ? 7 : 1}
                  events={shownEvents}
                  busy={busyBlocks}
                  onSelectEvent={openDetail}
                  onCreate={(start, _end, anchor) => openQuickAt(start, anchor)}
                  onDropTask={onDropTask}
                />
              )}
            </div>
            {showTray && <ScheduleTasksTray />}
          </div>
        </div>
      </div>

      {/* people picker */}
      {pickerAnchor && (
        <PeoplePicker
          anchor={pickerAnchor}
          onClose={() => setPickerAnchor(null)}
          people={profiles.filter((p) => p.id !== me?.id && !overlay.some((o) => o.id === p.id))}
          onPick={(p) => {
            setOverlay((o) => [...o, { id: p.id, name: p.full_name || p.email.split("@")[0], color: PERSON_COLORS[o.length % PERSON_COLORS.length] }]);
            setPickerAnchor(null);
          }}
        />
      )}

      {/* day-overflow popover */}
      {dayPop && (
        <Popover anchor={dayPop.anchor} onClose={() => setDayPop(null)} width={264}>
          <div className="scr-cal">
            <div className="cal-pop">
              <div className="cal-pop-head">
                <div className="dd">
                  <span className="wd">{dayPop.date.toLocaleDateString(undefined, { weekday: "short" })}</span>
                  <span className="dn">{dayPop.date.getDate()}</span>
                </div>
                <button className="x" onClick={() => setDayPop(null)}>
                  <Icon name="x" />
                </button>
              </div>
              <div className="cal-pop-body">
                {dayPop.list.map((ev) =>
                  ev.kind === "deadline" ? (
                    <button
                      key={ev.id}
                      className="cal-due"
                      onClick={(e) => {
                        setDayPop(null);
                        openDetail(ev, e.currentTarget);
                      }}
                    >
                      <span className="flag" />
                      <span className="tt">{ev.title}</span>
                    </button>
                  ) : (
                    <button
                      key={ev.id}
                      className={`cal-pill ${ev.kind}`}
                      onClick={(e) => {
                        setDayPop(null);
                        openDetail(ev, e.currentTarget);
                      }}
                    >
                      <span className="tm">{ev.start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                      <span className="tt">{ev.title}</span>
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>
        </Popover>
      )}

      {/* quick-create */}
      {quick && <QuickCreatePopover anchor={quick.anchor} defaultStart={quick.at} onClose={() => setQuick(null)} />}

      {/* event detail */}
      {selected && <EventDetailPopover event={selected.ev} anchor={selected.anchor} onClose={() => setSelected(null)} />}
    </div>
  );
}

/* Simple people/department picker for the availability overlay. */
function PeoplePicker({
  anchor,
  onClose,
  people,
  onPick,
}: {
  anchor: DOMRect;
  onClose: () => void;
  people: { id: string; full_name: string | null; email: string; avatar_color: string }[];
  onPick: (p: { id: string; full_name: string | null; email: string; avatar_color: string }) => void;
}) {
  const [q, setQ] = React.useState("");
  const filtered = people.filter(
    (p) => !q || (p.full_name ?? "").toLowerCase().includes(q.toLowerCase()) || p.email.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Popover anchor={anchor} onClose={onClose} width={300}>
      <div className="scr-cal">
        <div className="cal-pop" style={{ width: 300 }}>
          <div className="dd-search" style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
            <Icon name="search" />
            <input
              autoFocus
              placeholder="Search people…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ border: 0, background: "transparent", outline: "none", font: "inherit", color: "var(--fg)", width: "100%" }}
            />
          </div>
          <div className="cal-pop-body" style={{ maxHeight: 280 }}>
            {filtered.length === 0 && <div style={{ padding: "10px 12px", color: "var(--fg-soft)", fontSize: "var(--t-sm)" }}>No people match</div>}
            {filtered.map((p) => (
              <button
                key={p.id}
                className="dd-opt"
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 8px", borderRadius: "var(--r-sm)", cursor: "pointer", border: 0, background: "transparent", width: "100%", textAlign: "left" }}
                onClick={() => onPick(p)}
              >
                <span className="avatar sm" style={{ background: p.avatar_color }}>
                  {initials(p.full_name, p.email)}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: "var(--t-sm)", fontWeight: "var(--w-semibold)", color: "var(--fg)" }}>
                    {p.full_name || p.email.split("@")[0]}
                  </span>
                  <span style={{ display: "block", fontSize: "var(--t-micro)", color: "var(--fg-soft)" }}>{p.email}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Popover>
  );
}

function inSameWeek(a: Date, b: Date): boolean {
  const sa = startOfWeek(a).getTime();
  const sb = startOfWeek(b).getTime();
  return sa === sb;
}

export { weekDays };
