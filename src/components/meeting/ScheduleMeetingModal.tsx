"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useProfiles, useProjects } from "@/hooks/queries";
import { useScheduleMeeting } from "@/hooks/mutations";
import "@/styles/screens/meeting-start.css";

/* Schedule-meeting composer. Ported from the design bundle's
 * "Orbit Start & Schedule Meeting.html" (.ms-modal.ms-composer): title, agenda,
 * when (date + start/end), invitees people-picker, link-to-project, require-lobby.
 * Rendered by MeetingController (the global meeting overlay owner) and dismissed
 * via onClose; the optional detail (projectId / conversationId) preselects context. */

export type ScheduleContext = { projectId?: string | null; conversationId?: string | null };

type Person = { id: string; full_name: string | null; email: string; avatar_color: string };
type Project = { id: string; key: string; name: string };

// A stable swatch color for a project, keyed off its id (the project row carries no
// color; the design shows a colored dot, so we map deterministically into the palette).
const PROJECT_SWATCHES = [
  "var(--blue-500)",
  "var(--indigo-600)",
  "var(--green-600)",
  "var(--amber-600)",
  "var(--slate-500)",
];
function projectSwatch(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PROJECT_SWATCHES[h % PROJECT_SWATCHES.length];
}

// Default the date/time pickers to the next round half-hour, 30-minute meeting.
function defaultWhen(): { date: string; start: string; end: string } {
  const now = new Date();
  now.setMinutes(now.getMinutes() < 30 ? 30 : 60, 0, 0);
  const end = new Date(now.getTime() + 30 * 60_000);
  const d = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const t = (x: Date) => `${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;
  return { date: d(now), start: t(now), end: t(end) };
}

// Combine a YYYY-MM-DD date and HH:MM time into an ISO timestamp (local zone).
function toIso(date: string, time: string): string {
  return new Date(`${date}T${time}`).toISOString();
}

function prettyDate(date: string): string {
  if (!date) return "Pick a date";
  const d = new Date(`${date}T00:00`);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export default function ScheduleMeetingModal({
  context,
  onClose,
}: {
  context: ScheduleContext;
  onClose: () => void;
}) {
  const people = (useProfiles().data ?? []) as Person[];
  const projects = (useProjects().data?.projects ?? []) as Project[];
  const schedule = useScheduleMeeting();

  const [title, setTitle] = React.useState("");
  const [agenda, setAgenda] = React.useState("");
  const initialWhen = React.useMemo(defaultWhen, []);
  const [date, setDate] = React.useState(initialWhen.date);
  const [start, setStart] = React.useState(initialWhen.start);
  const [end, setEnd] = React.useState(initialWhen.end);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [query, setQuery] = React.useState("");
  const [projectId, setProjectId] = React.useState<string | null>(context.projectId ?? null);
  const [requireLobby, setRequireLobby] = React.useState(true);
  const [ddOpen, setDdOpen] = React.useState(false);

  // Escape closes the modal.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const selectedPeople = React.useMemo(
    () => selected.map((id) => people.find((p) => p.id === id)).filter(Boolean) as Person[],
    [selected, people],
  );

  const filteredPeople = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => {
      if (!q) return true;
      const name = (p.full_name ?? "").toLowerCase();
      return name.includes(q) || p.email.toLowerCase().includes(q);
    });
  }, [people, query]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const project = projects.find((p) => p.id === projectId) ?? null;
  const canSchedule = title.trim().length > 0 && !!date && !!start && !!end && !schedule.isPending;

  const submit = async () => {
    if (!canSchedule) return;
    await schedule.mutateAsync({
      title: title.trim(),
      agenda: agenda.trim() || null,
      projectId: projectId,
      conversationId: context.conversationId ?? null,
      start: toIso(date, start),
      end: toIso(date, end),
      requireLobby,
      inviteeIds: selected,
    });
    onClose();
  };

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div className="scr-ms">
      <div className="ms-frame" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="ms-scrim" onMouseDown={onClose} />
        <div className="ms-center">
          <div className="ms-modal ms-composer" onMouseDown={stop} role="dialog" aria-modal="true">
            <div className="ms-head">
              <div className="htext">
                <h2 className="ms-title">Schedule meeting</h2>
                <p className="ms-sub">Set a time and invite people. They’ll get a notification with the link.</p>
              </div>
              <button className="icon-btn ms-close" aria-label="Close" onClick={onClose}>
                <Icon name="x" />
              </button>
            </div>

            <div className="ms-body">
              {/* Title */}
              <div className="ms-field">
                <div className="ms-label">Title</div>
                <input
                  type="text"
                  className="ms-input"
                  placeholder="e.g. Weekly sync"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                />
              </div>

              {/* Agenda */}
              <div className="ms-field">
                <div className="ms-label">
                  Agenda <span className="opt">Markdown ok</span>
                </div>
                <div className="ms-textarea-wrap">
                  <textarea
                    className="ms-textarea"
                    rows={3}
                    placeholder="What this call is about — topics, blockers, decisions to make."
                    value={agenda}
                    onChange={(e) => setAgenda(e.target.value)}
                  />
                  <span className="ms-md">
                    <Icon name="bold" />
                    Markdown
                  </span>
                </div>
              </div>

              {/* When */}
              <div className="ms-field">
                <div className="ms-label">When</div>
                <div className="ms-when">
                  <label className="ms-pick date">
                    <Icon name="calendar" />
                    <span>{prettyDate(date)}</span>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                      aria-label="Date"
                    />
                  </label>
                  <label className="ms-pick time">
                    <Icon name="clock" />
                    <input
                      type="time"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                      style={{ border: 0, background: "transparent", outline: "none", font: "inherit", color: "inherit", width: 60 }}
                      aria-label="Start time"
                    />
                  </label>
                  <span className="dash">–</span>
                  <label className="ms-pick time">
                    <input
                      type="time"
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                      style={{ border: 0, background: "transparent", outline: "none", font: "inherit", color: "inherit", width: 60 }}
                      aria-label="End time"
                    />
                  </label>
                </div>
              </div>

              {/* Invitees */}
              <div className="ms-field">
                <div className="ms-label">
                  Invitees <span className="opt">{selected.length} selected</span>
                </div>
                <div className="ms-invitees">
                  {selectedPeople.length > 0 && (
                    <div className="ms-chips">
                      {selectedPeople.map((p) => (
                        <span className="ms-chip" key={p.id}>
                          <span className="avatar xs" style={{ background: p.avatar_color }}>
                            {initials(p.full_name, p.email)}
                          </span>
                          {p.full_name || p.email.split("@")[0]}
                          <button className="x" aria-label="Remove" onClick={() => toggle(p.id)}>
                            <Icon name="x" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="ms-pickbox">
                    <div className="ms-pick-search">
                      <Icon name="search" />
                      <input
                        type="text"
                        placeholder="Search people to invite…"
                        autoComplete="off"
                        spellCheck={false}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <div className="ms-pick-list">
                      {filteredPeople.length === 0 ? (
                        <div className="ms-pick-empty">No people match “{query}”.</div>
                      ) : (
                        filteredPeople.map((p) => {
                          const sel = selected.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              className={`ms-prow${sel ? " sel" : ""}`}
                              onClick={() => toggle(p.id)}
                            >
                              <span className="avatar sm" style={{ background: p.avatar_color }}>
                                {initials(p.full_name, p.email)}
                              </span>
                              <span className="who">
                                <span className="n">{p.full_name || p.email.split("@")[0]}</span>
                                <span className="r">{p.email}</span>
                              </span>
                              <span className="check">
                                <Icon name="check" />
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Link to project */}
              <div className="ms-field">
                <div className="ms-label">
                  Link to project <span className="opt">Optional</span>
                </div>
                <div className={`dd${ddOpen ? " open" : ""}`} onClick={stop}>
                  <button
                    className="dd-trigger"
                    type="button"
                    onClick={() => setDdOpen((o) => !o)}
                  >
                    {project ? (
                      <>
                        <span className="sw" style={{ background: projectSwatch(project.id) }} />
                        <span>{project.name}</span>
                      </>
                    ) : (
                      <span className="ph">No project</span>
                    )}
                    <Icon name="chevron-down" className="chev" size={15} />
                  </button>
                  <div className="dd-menu" role="listbox">
                    {projects.map((p) => (
                      <div
                        key={p.id}
                        className={`dd-opt${projectId === p.id ? " sel" : ""}`}
                        role="option"
                        aria-selected={projectId === p.id}
                        onClick={() => {
                          setProjectId(p.id);
                          setDdOpen(false);
                        }}
                      >
                        <span className="sw" style={{ background: projectSwatch(p.id) }} />
                        <span className="nm">{p.name}</span>
                        <span className="check">
                          <Icon name="check" size={15} />
                        </span>
                      </div>
                    ))}
                    <div className="dd-sep" style={{ height: 1, background: "var(--border-subtle)", margin: "5px 4px" }} />
                    <div
                      className={`dd-opt${projectId === null ? " sel" : ""}`}
                      role="option"
                      aria-selected={projectId === null}
                      onClick={() => {
                        setProjectId(null);
                        setDdOpen(false);
                      }}
                    >
                      <span className="lead-ic">
                        <Icon name="circle-slash" />
                      </span>
                      <span className="nm">No project</span>
                      <span className="check">
                        <Icon name="check" size={15} />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Require lobby */}
              <div className="ms-field">
                <div className="ms-switchrow">
                  <span className="swc">
                    <Icon name="shield-check" />
                  </span>
                  <div className="swt">
                    <div className="l">Require lobby</div>
                    <div className="h">
                      Guests wait until the host admits them — keeps the room locked until you’re ready.
                    </div>
                  </div>
                  <button
                    className={`switch${requireLobby ? " on" : ""}`}
                    role="switch"
                    aria-checked={requireLobby}
                    aria-label="Require lobby"
                    onClick={() => setRequireLobby((v) => !v)}
                  >
                    <span className="knob" />
                  </button>
                </div>
              </div>
            </div>

            <div className="ms-foot">
              <div className="ms-foot-hint">
                <Icon name="bell" />
                <span>Invitees get a notification</span>
              </div>
              <span className="spacer" />
              <button className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={submit} disabled={!canSchedule}>
                <Icon name="calendar-plus" />
                {schedule.isPending ? "Scheduling…" : "Schedule"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
