"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useStartHuddle } from "@/hooks/mutations";
import type { ScheduleContext } from "./ScheduleMeetingModal";

// Lazy-load the overlays so the WebRTC pipeline (useMeetingSignaling) and the
// schedule/lobby UIs are only fetched once a meeting flow actually opens —
// they render nothing until then, so deferring them is invisible.
const MeetingRoom = dynamic(() => import("./MeetingRoom"), { ssr: false });
const LobbyModal = dynamic(() => import("./LobbyModal"), { ssr: false });
const ScheduleMeetingModal = dynamic(() => import("./ScheduleMeetingModal"), { ssr: false });

/* ------------------------------------------------------------------ *
 * MeetingController — the single global meeting overlay owner, mounted
 * once in app/(app)/layout.tsx next to <HandoffComposer/>. It listens for
 * window CustomEvents and owns exactly one active overlay at a time:
 *
 *   orbit:start-meeting  { conversationId? }
 *     · with a conversationId → start a huddle, then open <MeetingRoom/>
 *     · without one (e.g. the ⌘K "Start huddle" with no channel context)
 *       → fall back to the schedule composer (you can't huddle nowhere)
 *   orbit:join-meeting   { meetingId }
 *     → open the pre-join <LobbyModal/>; it runs the device check + join
 *       (showing the "waiting for host" state when a lobby holds you) and
 *       calls onAdmitted once you're in, at which point we swap to the room
 *   orbit:schedule-meeting { projectId?, conversationId? }
 *     → open <ScheduleMeetingModal/>
 *
 * Only one of MeetingRoom / LobbyModal / ScheduleMeetingModal renders at a
 * time; everything is driven by these events so any surface (a channel,
 * ⌘K, the banner) can launch the flow without prop-drilling.
 * ------------------------------------------------------------------ */

type Overlay =
  | { kind: "room"; meetingId: string }
  | { kind: "lobby"; meetingId: string }
  | { kind: "schedule"; context: ScheduleContext }
  | null;

export default function MeetingController() {
  const [overlay, setOverlay] = React.useState<Overlay>(null);
  const startHuddle = useStartHuddle();

  const close = React.useCallback(() => setOverlay(null), []);

  React.useEffect(() => {
    const onStart = (e: Event) => {
      const detail = (e as CustomEvent<{ conversationId?: string }>).detail ?? {};
      if (detail.conversationId) {
        // Start (or rejoin) the conversation's huddle, then drop straight into the room.
        startHuddle.mutate(
          { conversationId: detail.conversationId },
          { onSuccess: (meeting) => meeting?.id && setOverlay({ kind: "room", meetingId: meeting.id }) },
        );
      } else {
        // No channel context to huddle in — offer to schedule one instead.
        setOverlay({ kind: "schedule", context: {} });
      }
    };

    const onJoin = (e: Event) => {
      const meetingId = (e as CustomEvent<{ meetingId?: string }>).detail?.meetingId;
      if (meetingId) setOverlay({ kind: "lobby", meetingId });
    };

    const onSchedule = (e: Event) => {
      const detail = (e as CustomEvent<ScheduleContext>).detail ?? {};
      setOverlay({ kind: "schedule", context: detail });
    };

    window.addEventListener("orbit:start-meeting", onStart);
    window.addEventListener("orbit:join-meeting", onJoin);
    window.addEventListener("orbit:schedule-meeting", onSchedule);
    return () => {
      window.removeEventListener("orbit:start-meeting", onStart);
      window.removeEventListener("orbit:join-meeting", onJoin);
      window.removeEventListener("orbit:schedule-meeting", onSchedule);
    };
  }, [startHuddle]);

  if (!overlay) return null;

  if (overlay.kind === "room") {
    return <MeetingRoom meetingId={overlay.meetingId} onClose={close} />;
  }
  if (overlay.kind === "lobby") {
    return (
      <LobbyModal
        meetingId={overlay.meetingId}
        onAdmitted={() => setOverlay({ kind: "room", meetingId: overlay.meetingId })}
        onClose={close}
      />
    );
  }
  return <ScheduleMeetingModal context={overlay.context} onClose={close} />;
}
