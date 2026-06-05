// Shared calendar domain: the unified CalEvent shape the views render, the item-type
// color/icon vocabulary the designs landed on, and the date math the month/week/day grids
// use. Imported by the calendar hooks (queries/mutations) and every calendar component so
// there is one source of truth for "what is an event" and "how is a week laid out".

export type CalKind = "meeting" | "focus" | "deadline" | "reminder";

// One item on the calendar, normalized from meetings / tasks / calendar_event rows.
export type CalEvent = {
  id: string; // stable per source row (prefixed so ids never collide across kinds)
  kind: CalKind;
  title: string;
  start: Date;
  end: Date | null; // null => point-in-time (reminder) or all-day (deadline)
  allDay: boolean; // deadlines render in the all-day lane / as a day marker
  // source linkage for the detail popover + actions:
  meetingId?: string;
  calendarEventId?: string;
  taskId?: string;
  taskKey?: string;
  // display extras:
  status?: string | null;
  priority?: string | null;
  projectName?: string | null;
  deptColor?: string | null;
  reminderOffsets?: number[]; // minutes-before, for focus/reminder
};

// The fixed item-type vocabulary (matches the design's --ev* classes):
//   meeting = blue (--st-prog), focus = indigo (--accent), deadline = amber (--st-wait),
//   reminder = accent w/ alarm-clock. evtClass() drives the per-item CSS custom props.
export function evtClass(kind: CalKind): string {
  return `evt-${kind}`;
}

export function kindIcon(kind: CalKind): string {
  switch (kind) {
    case "meeting":
      return "video";
    case "focus":
      return "target";
    case "deadline":
      return "flag";
    case "reminder":
      return "alarm-clock";
  }
}

export function kindLabel(kind: CalKind): string {
  switch (kind) {
    case "meeting":
      return "Meeting";
    case "focus":
      return "Focus block";
    case "deadline":
      return "Due date";
    case "reminder":
      return "Reminder";
  }
}

/* ----------------------------- date helpers ----------------------------- */

export const MS_MIN = 60_000;
export const MS_DAY = 86_400_000;

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

// Monday-first week start (Silk is a work tool — weeks start Monday).
export function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7; // 0 = Monday
  return addDays(x, -dow);
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isToday(d: Date): boolean {
  return sameDay(d, new Date());
}

// The 6×7 (42-cell) grid for a month view, starting on the Monday on/just before the 1st.
export function monthGridDays(focus: Date): Date[] {
  const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
  const gridStart = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

// The 7 days of the week containing `focus` (Mon..Sun).
export function weekDays(focus: Date): Date[] {
  const s = startOfWeek(focus);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}

export function minutesSinceMidnight(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/* ----------------------------- formatting ----------------------------- */

export function fmtTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function fmtTimeRange(start: Date, end: Date | null): string {
  return end ? `${fmtTime(start)} – ${fmtTime(end)}` : fmtTime(start);
}

export function fmtDayFull(d: Date): string {
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function fmtMonthYear(d: Date): string {
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

// "Jun 2 – 8" / "Jun 30 – Jul 6" style range title for the week view.
export function fmtWeekRange(focus: Date): string {
  const days = weekDays(focus);
  const a = days[0];
  const b = days[6];
  const aM = a.toLocaleDateString(undefined, { month: "short" });
  const bM = b.toLocaleDateString(undefined, { month: "short" });
  return aM === bM
    ? `${aM} ${a.getDate()} – ${b.getDate()}`
    : `${aM} ${a.getDate()} – ${bM} ${b.getDate()}`;
}

// Human label for a reminder offset (minutes-before). 0 => "At time".
export function offsetLabel(min: number): string {
  if (min <= 0) return "At time";
  if (min < 60) return `${min} min before`;
  if (min < 1440) {
    const h = Math.round(min / 60);
    return `${h} hr${h > 1 ? "s" : ""} before`;
  }
  const d = Math.round(min / 1440);
  return `${d} day${d > 1 ? "s" : ""} before`;
}

// Parse a DATE-only string ('YYYY-MM-DD') as local midnight (not UTC) so deadlines land on
// the right day regardless of timezone.
export function parseDateOnly(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}
