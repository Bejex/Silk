"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { useSchedulableTasks } from "@/hooks/queries";
import { useCreateCalendarEvent } from "@/hooks/mutations";
import { Popover } from "./Popover";
import "@/styles/screens/calendar-quickcreate.css";

type Mode = "focus" | "reminder" | "meeting";

// offset presets (minutes-before); null = no reminder
const FOCUS_OFFSETS: { label: string; v: number | null }[] = [
  { label: "None", v: null },
  { label: "At start", v: 0 },
  { label: "5 min", v: 5 },
  { label: "15 min", v: 15 },
  { label: "1 hr", v: 60 },
];
const REMINDER_OFFSETS: { label: string; v: number }[] = [
  { label: "At time", v: 0 },
  { label: "10 min", v: 10 },
  { label: "30 min", v: 30 },
  { label: "1 hr", v: 60 },
  { label: "1 day", v: 1440 },
];

/* Quick-create popover: a 3-way segmented composer anchored to the New button or a clicked
 * slot. Focus block + Reminder write a real calendar_event; Meeting hands off to the existing
 * Schedule-meeting modal via the global orbit:schedule-meeting event. */
export function QuickCreatePopover({
  anchor,
  defaultStart,
  onClose,
}: {
  anchor: DOMRect;
  defaultStart: Date;
  onClose: () => void;
}) {
  const tasks = useSchedulableTasks().data ?? [];
  const create = useCreateCalendarEvent();

  const [mode, setMode] = React.useState<Mode>("focus");
  const [date, setDate] = React.useState(toDateInput(defaultStart));
  const [start, setStart] = React.useState(toTimeInput(defaultStart));
  const [end, setEnd] = React.useState(toTimeInput(addHour(defaultStart)));
  const [taskId, setTaskId] = React.useState<string | null>(null);
  const [ddOpen, setDdOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [focusOffset, setFocusOffset] = React.useState<number | null>(0);
  const [remOffset, setRemOffset] = React.useState<number>(0);

  const task = tasks.find((t) => t.id === taskId) ?? null;
  const filtered = tasks.filter(
    (t) => !query || t.title.toLowerCase().includes(query.toLowerCase()) || t.key.toLowerCase().includes(query.toLowerCase()),
  );

  const addBlock = async () => {
    await create.mutateAsync({
      kind: "focus",
      title: task ? task.title : "Focus block",
      taskId: taskId,
      start: toIso(date, start),
      end: toIso(date, end),
      reminderOffsets: focusOffset == null ? [] : [focusOffset],
    });
    onClose();
  };

  const addReminder = async () => {
    if (!title.trim()) return;
    await create.mutateAsync({
      kind: "reminder",
      title: title.trim(),
      start: toIso(date, start),
      end: null,
      reminderOffsets: [remOffset],
    });
    onClose();
  };

  const openScheduler = () => {
    window.dispatchEvent(new CustomEvent("orbit:schedule-meeting", { detail: {} }));
    onClose();
  };

  return (
    <Popover anchor={anchor} onClose={onClose} width={372}>
      <div className="scr-cal">
        <div className="scr-cal-create" data-type={mode}>
          <div className="cc-head">
            <div className="seg" role="tablist">
              {(["focus", "reminder", "meeting"] as Mode[]).map((m) => (
                <button
                  key={m}
                  className={mode === m ? "active" : ""}
                  onClick={() => setMode(m)}
                  role="tab"
                  aria-selected={mode === m}
                >
                  <Icon name={m === "focus" ? "target" : m === "reminder" ? "bell" : "users"} />
                  <span className="lab">{m === "focus" ? "Focus block" : m === "reminder" ? "Reminder" : "Meeting"}</span>
                </button>
              ))}
            </div>
          </div>

          {mode === "focus" && (
            <div className="cc-body focus">
              <div className="cc-field">
                <div className="cc-label">
                  Task <span className="opt">Optional</span>
                </div>
                <div className={`dd${ddOpen ? " open" : ""}`}>
                  <button className="dd-trigger" data-filled={task ? "1" : undefined} onClick={() => setDdOpen((o) => !o)}>
                    {task ? (
                      <>
                        <span className={`pri ${task.priority}`} />
                        <span className="key">{task.key}</span>
                        <span className="t-title">{task.title}</span>
                      </>
                    ) : (
                      <span className="ph">Pick a task or add a plain block</span>
                    )}
                    <Icon name="chevron-down" className="chev" />
                  </button>
                  <div className="dd-menu" role="listbox">
                    <div className="dd-search">
                      <Icon name="search" />
                      <input
                        placeholder="Search tasks…"
                        value={query}
                        autoFocus
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <div className="dd-list">
                      {filtered.length === 0 && <div className="dd-noresult">No tasks match</div>}
                      {filtered.map((t) => (
                        <div
                          key={t.id}
                          className={`dd-opt task${taskId === t.id ? " sel" : ""}`}
                          onClick={() => {
                            setTaskId(t.id);
                            setTitle(t.title);
                            setDdOpen(false);
                          }}
                        >
                          <span className={`pri ${t.priority}`} />
                          <span className="key">{t.key}</span>
                          <span className="t-title">{t.title}</span>
                          <span className="check">
                            <Icon name="check" />
                          </span>
                        </div>
                      ))}
                      <div className="dd-sep" />
                      <div
                        className={`dd-opt noblock${taskId === null ? " sel" : ""}`}
                        onClick={() => {
                          setTaskId(null);
                          setDdOpen(false);
                        }}
                      >
                        <span className="lead-ic">
                          <Icon name="circle-slash" />
                        </span>
                        <span className="t-title">No task — just a block</span>
                        <span className="check">
                          <Icon name="check" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <WhenRow date={date} start={start} end={end} setDate={setDate} setStart={setStart} setEnd={setEnd} range />

              <div className="cc-field">
                <div className="cc-label">
                  Reminder <span className="opt">Optional</span>
                </div>
                <div className="cc-offsets">
                  {FOCUS_OFFSETS.map((o) => (
                    <button
                      key={o.label}
                      className={`cc-chip${focusOffset === o.v ? " active" : ""}`}
                      onClick={() => setFocusOffset(o.v)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="cc-foot">
                <span className="cc-hint">
                  <Icon name="calendar" />
                  Holds the time on your calendar
                </span>
                <span className="sp" />
                <button className="btn btn-primary" onClick={addBlock} disabled={create.isPending}>
                  {create.isPending ? "Adding…" : "Add block"}
                </button>
              </div>
            </div>
          )}

          {mode === "reminder" && (
            <div className="cc-body reminder">
              <div className="cc-field">
                <div className="cc-label">Reminder</div>
                <input
                  className="input"
                  placeholder="What should we nudge you about?"
                  value={title}
                  autoFocus
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <WhenRow date={date} start={start} setDate={setDate} setStart={setStart} />
              <div className="cc-field">
                <div className="cc-label">Remind me</div>
                <div className="cc-offsets">
                  {REMINDER_OFFSETS.map((o) => (
                    <button
                      key={o.label}
                      className={`cc-chip${remOffset === o.v ? " active" : ""}`}
                      onClick={() => setRemOffset(o.v)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="cc-foot">
                <span className="cc-hint">
                  <Icon name="bell" />
                  A nudge — no time held
                </span>
                <span className="sp" />
                <button className="btn btn-primary" onClick={addReminder} disabled={!title.trim() || create.isPending}>
                  {create.isPending ? "Adding…" : "Add reminder"}
                </button>
              </div>
            </div>
          )}

          {mode === "meeting" && (
            <div className="cc-body meeting">
              <div className="cc-note">
                <span className="ni">
                  <Icon name="users" />
                </span>
                <span className="nt">
                  A meeting needs invitees and a room. <b>Open the full scheduler</b> to set it up.
                </span>
              </div>
              <div className="cc-prefill">
                <span>Pre-fills</span>
                <span className="pf">
                  <Icon name="calendar" />
                  {prettyDate(date)}
                </span>
                <span className="pf">
                  <Icon name="clock" />
                  {start} – {end}
                </span>
              </div>
              <div className="cc-foot">
                <span className="cc-hint">
                  <Icon name="arrow-up-right" />
                  Opens the scheduler
                </span>
                <span className="sp" />
                <button className="btn btn-primary" onClick={openScheduler}>
                  <Icon name="calendar-plus" />
                  Open scheduler
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Popover>
  );
}

function WhenRow({
  date,
  start,
  end,
  setDate,
  setStart,
  setEnd,
  range = false,
}: {
  date: string;
  start: string;
  end?: string;
  setDate: (v: string) => void;
  setStart: (v: string) => void;
  setEnd?: (v: string) => void;
  range?: boolean;
}) {
  return (
    <div className="cc-field">
      <div className="cc-label">When</div>
      <div className="ms-when">
        <label className="ms-pick date">
          <Icon name="calendar" />
          <span>{prettyDate(date)}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        </label>
        <label className="ms-pick time">
          <Icon name="clock" />
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Start time" />
        </label>
        {range && setEnd && (
          <>
            <span className="dash">–</span>
            <label className="ms-pick time">
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="End time" />
            </label>
          </>
        )}
      </div>
    </div>
  );
}

/* ----- date/time helpers ----- */
function pad(n: number): string {
  return String(n).padStart(2, "0");
}
function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function toTimeInput(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function addHour(d: Date): Date {
  return new Date(d.getTime() + 60 * 60_000);
}
function toIso(date: string, time: string): string {
  return new Date(`${date}T${time}`).toISOString();
}
function prettyDate(date: string): string {
  if (!date) return "Pick a date";
  const d = new Date(`${date}T00:00`);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
