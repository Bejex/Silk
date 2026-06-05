"use client";

import * as React from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMeeting } from "@/hooks/queries";
import { useCancelMeeting, useDeleteCalendarEvent, useSetTaskStatus } from "@/hooks/mutations";
import type { CalEvent } from "@/lib/calendar";
import { fmtDayFull, fmtTimeRange, kindIcon, kindLabel, offsetLabel } from "@/lib/calendar";
import { Popover } from "./Popover";
import "@/styles/screens/calendar-detail.css";

/* Event-detail popover — one layout, four type variants, each with real actions:
 *  meeting   → Join (orbit:join-meeting) · Reschedule/Edit (opens scheduler) · Cancel
 *  focus     → Mark task done · Delete block
 *  deadline  → Open task (link)
 *  reminder  → Delete
 */
export function EventDetailPopover({
  event,
  anchor,
  onClose,
}: {
  event: CalEvent;
  anchor: DOMRect;
  onClose: () => void;
}) {
  const meetingQ = useMeeting(event.kind === "meeting" ? event.meetingId ?? "" : "");
  const cancelMeeting = useCancelMeeting();
  const deleteEvent = useDeleteCalendarEvent();
  const setStatus = useSetTaskStatus();

  const evtClassName = `evt-${event.kind}`;
  const meeting = meetingQ.data;
  const soon = event.start.getTime() - Date.now() < 10 * 60_000;
  const live = event.status === "live";
  const canJoin = event.kind === "meeting" && (live || soon);

  const join = () => {
    if (event.meetingId) window.dispatchEvent(new CustomEvent("orbit:join-meeting", { detail: { meetingId: event.meetingId } }));
    onClose();
  };
  const reschedule = () => {
    window.dispatchEvent(new CustomEvent("orbit:schedule-meeting", { detail: {} }));
    onClose();
  };
  const doCancel = async () => {
    if (event.meetingId) await cancelMeeting.mutateAsync({ meetingId: event.meetingId });
    onClose();
  };
  const markDone = async () => {
    if (event.taskId) await setStatus.mutateAsync({ taskId: event.taskId, status: "done" });
    onClose();
  };
  const removeBlock = async () => {
    if (event.calendarEventId) await deleteEvent.mutateAsync({ id: event.calendarEventId });
    onClose();
  };

  return (
    <Popover anchor={anchor} onClose={onClose} width={332}>
      <div className="scr-cal">
        <div className={`scr-cal-detail ${evtClassName}`}>
          <div className="cd-head">
            <span className="cd-glyph">
              <Icon name={kindIcon(event.kind)} />
            </span>
            <div className="cd-htext">
              <div className="cd-type">{kindLabel(event.kind)}</div>
              <div className="cd-title">{event.title}</div>
            </div>
            <button className="cd-close" aria-label="Close" onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>

          <div className="cd-meta">
            <Icon name="clock" />
            <span className="cd-when">
              {fmtDayFull(event.start)} · {fmtTimeRange(event.start, event.end)}
            </span>
            {live && (
              <span className="cd-live">
                <span className="pulse" />
                Live
              </span>
            )}
          </div>

          {/* ---- MEETING ---- */}
          {event.kind === "meeting" && (
            <>
              <div className="cd-body">
                {meeting?.meeting.agenda && (
                  <>
                    <div className="cd-sec-label">Agenda</div>
                    <div className="cd-agenda">{meeting.meeting.agenda}</div>
                  </>
                )}
                {meeting && meeting.participants.length > 0 && (
                  <div className="cd-rsvp">
                    <div className="cd-attendees">
                      {meeting.participants.slice(0, 6).map((p) => {
                        const pip =
                          p.invite_status === "accepted" || p.invite_status === "admitted"
                            ? "yes"
                            : p.invite_status === "declined"
                              ? "no"
                              : "maybe";
                        return (
                          <span className="cd-att" key={p.id}>
                            <span className="avatar sm" style={{ background: p.profile?.avatar_color ?? "var(--slate-500)" }}>
                              {initials(p.profile?.full_name ?? null, p.profile?.email ?? "?")}
                            </span>
                            <span className={`pip ${pip}`} />
                          </span>
                        );
                      })}
                    </div>
                    <div className="cd-rsvp-sum">
                      <b>{meeting.participants.length}</b> invited
                    </div>
                  </div>
                )}
              </div>
              <div className="cd-foot">
                {canJoin && (
                  <div className="cd-foot-row">
                    <button className="btn btn-primary full" onClick={join}>
                      <Icon name="video" />
                      Join
                    </button>
                  </div>
                )}
                <div className="cd-foot-row">
                  <button className="btn" onClick={reschedule}>
                    <Icon name="pencil" />
                    Reschedule
                  </button>
                  <button className="btn cd-danger" onClick={doCancel} disabled={cancelMeeting.isPending}>
                    <Icon name="x" />
                    Cancel
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ---- FOCUS BLOCK ---- */}
          {event.kind === "focus" && (
            <>
              <div className="cd-body">
                {event.taskId ? (
                  <div className="cd-task">
                    <div className="cd-task-top">
                      <span className="cd-task-tt">{event.title}</span>
                    </div>
                  </div>
                ) : (
                  <div className="cd-note">{event.title}</div>
                )}
              </div>
              <div className="cd-foot">
                {event.taskId && (
                  <div className="cd-foot-row">
                    <button className="btn btn-primary full" onClick={markDone} disabled={setStatus.isPending}>
                      <Icon name="check" />
                      Mark task done
                    </button>
                  </div>
                )}
                <div className="cd-foot-row">
                  <button className="btn cd-danger full" onClick={removeBlock} disabled={deleteEvent.isPending}>
                    <Icon name="trash-2" />
                    Delete block
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ---- DUE DATE (read-only) ---- */}
          {event.kind === "deadline" && (
            <>
              <div className="cd-body">
                <div className="cd-task">
                  <div className="cd-task-top">
                    {event.taskKey && <span className="cd-task-key">{event.taskKey}</span>}
                    <span className="cd-task-tt">{event.title}</span>
                  </div>
                </div>
                <div className="cd-hint">
                  <Icon name="info" />
                  Mirrors the task's due date.
                </div>
              </div>
              <div className="cd-foot">
                <div className="cd-foot-row">
                  {event.taskKey ? (
                    <Link className="btn btn-primary full" href={`/tasks/${event.taskKey}`} onClick={onClose}>
                      <Icon name="arrow-up-right" />
                      Open task
                    </Link>
                  ) : null}
                </div>
              </div>
            </>
          )}

          {/* ---- REMINDER ---- */}
          {event.kind === "reminder" && (
            <>
              <div className="cd-body">
                <div className="cd-note">{event.title}</div>
                {event.reminderOffsets && event.reminderOffsets.length > 0 && (
                  <div className="cd-offset">
                    <Icon name="alarm-clock" />
                    {offsetLabel(event.reminderOffsets[0])}
                  </div>
                )}
              </div>
              <div className="cd-foot">
                <div className="cd-foot-row">
                  <button className="btn cd-danger full" onClick={removeBlock} disabled={deleteEvent.isPending}>
                    <Icon name="trash-2" />
                    Dismiss reminder
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Popover>
  );
}
