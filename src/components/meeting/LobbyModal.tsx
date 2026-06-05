"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMeeting } from "@/hooks/queries";
import { useRealtimeMeeting } from "@/hooks/realtime";
import { useJoinMeeting, useAdmitParticipant } from "@/hooks/mutations";
import "@/styles/screens/meeting-start.css";

/* ------------------------------------------------------------------ *
 * LobbyModal — the pre-join device-check modal, ported from the lobby
 * parts of "Orbit Start & Schedule Meeting" (.ms-modal.ms-lobby): a
 * mirrored self-preview with mic/cam toggles + device labels, then either
 * "Join now" (no lobby) or the "Waiting for host to admit you…" spinner
 * (lobby required, not yet admitted), plus a host admit prompt (a row per
 * waiting person with Admit). When admitted (or on Join-now), onAdmitted()
 * lets the controller swap us into <MeetingRoom/>.
 *
 * Media is feature-detected: in an insecure (plain-HTTP) context, or when
 * the user denies access, navigator.mediaDevices is unavailable — we show
 * the camera-off avatar fallback + a small "Camera/mic need HTTPS" note and
 * still allow joining (media simply won't flow).
 *
 * The preview acquires a LOCAL-ONLY stream for the device check; it does NOT
 * join the meeting's P2P mesh — that begins only once the room opens, so a
 * lobby-held guest never streams before admission.
 * ------------------------------------------------------------------ */

const hasMediaSupport = (): boolean =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export default function LobbyModal({
  meetingId,
  onAdmitted,
  onClose,
}: {
  meetingId: string;
  onAdmitted: () => void;
  onClose: () => void;
}) {
  const { data } = useMeeting(meetingId);
  useRealtimeMeeting(meetingId);
  const join = useJoinMeeting();
  const admit = useAdmitParticipant();

  const meeting = data?.meeting ?? null;
  const me = data?.myId ? data.participants.find((p) => p.profile_id === data.myId)?.profile ?? null : null;
  const myStatus = data?.myInviteStatus ?? null;
  const isHost = data?.myRole === "host";
  const waiting = data?.waiting ?? [];

  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [noMedia, setNoMedia] = React.useState(false);
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(true);
  const [joined, setJoined] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  // Acquire a local-only preview stream (feature-detected). Stops on unmount.
  React.useEffect(() => {
    let cancelled = false;
    if (!hasMediaSupport()) {
      setNoMedia(true);
      return;
    }
    let local: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ audio: true, video: true })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        local = s;
        setStream(s);
      })
      .catch(() => {
        if (!cancelled) setNoMedia(true);
      });
    return () => {
      cancelled = true;
      local?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Bind the preview stream to the <video> element.
  React.useEffect(() => {
    const el = videoRef.current;
    if (el && el.srcObject !== stream) el.srcObject = stream;
  }, [stream]);

  const toggleMic = () => {
    const next = !micOn;
    stream?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };
  const toggleCam = () => {
    const next = !camOn;
    stream?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
  };

  // Once admitted (immediately, or after the host admits me via Realtime), enter the room.
  React.useEffect(() => {
    if (joined && myStatus === "admitted") onAdmitted();
  }, [joined, myStatus, onAdmitted]);

  const handleJoin = () => {
    if (!meeting) return;
    join.mutate(
      { meetingId: meeting.id },
      {
        onSuccess: (participant) => {
          setJoined(true);
          if (participant?.invite_status === "admitted") onAdmitted();
        },
      },
    );
  };

  if (!meeting) return null;

  const name = me?.full_name || me?.email?.split("@")[0] || "You";
  const hasVideo = camOn && !noMedia && !!stream;
  // Waiting: I joined, a lobby is required, and the host has not admitted me yet.
  const isWaiting = joined && myStatus === "waiting";

  return (
    <div className="scr-ms">
      <div className="ms-frame lobby">
        <div className="ms-scrim" onClick={onClose} />
        <div className="ms-center mid">
          <div className="ms-modal ms-lobby" role="dialog" aria-modal="true">
            <div className="ms-head">
              <div className="htext">
                <h2 className="ms-title">{isWaiting ? "You’re in the lobby" : "Ready to join?"}</h2>
                <p className="ms-sub">
                  <b style={{ color: "var(--fg-secondary)", fontWeight: "var(--w-semibold)" }}>
                    {meeting.title || "Live call"}
                  </b>
                </p>
              </div>
              <button className="icon-btn ms-close" aria-label="Close" onClick={onClose}>
                <Icon name="x" />
              </button>
            </div>

            <div className="ms-lobby-body">
              {/* mirrored device preview */}
              <div className={`ms-preview${hasVideo ? "" : " camoff"}`}>
                <video ref={videoRef} className="feed" autoPlay playsInline muted />
                <div className="camoff-art">
                  <span className="avatar" style={{ background: me?.avatar_color ?? "var(--blue-600)" }}>
                    {initials(me?.full_name, me?.email)}
                  </span>
                </div>
                <span className="pname">
                  <Icon name={micOn ? "mic" : "mic-off"} className={`micic${micOn ? "" : " muted"}`} />
                  <span className="nm">{name}</span>
                </span>
                <div className="dev-toggles">
                  <button
                    className={`ms-dev-btn${micOn ? "" : " off"}`}
                    onClick={toggleMic}
                    disabled={noMedia}
                    aria-label="Toggle microphone"
                  >
                    <Icon name={micOn ? "mic" : "mic-off"} />
                  </button>
                  <button
                    className={`ms-dev-btn${camOn ? "" : " off"}`}
                    onClick={toggleCam}
                    disabled={noMedia}
                    aria-label="Toggle camera"
                  >
                    <Icon name={camOn ? "video" : "video-off"} />
                  </button>
                </div>
              </div>

              {/* device labels */}
              <div className="ms-devices">
                <div className="ms-devsel">
                  <span className="di">
                    <Icon name="video" />
                  </span>
                  <span className="dl">
                    <span className="k">Camera</span>
                    <span className="v">
                      {noMedia ? "Unavailable" : stream?.getVideoTracks()[0]?.label || "Default camera"}
                    </span>
                  </span>
                </div>
                <div className="ms-devsel">
                  <span className="di">
                    <Icon name="mic" />
                  </span>
                  <span className="dl">
                    <span className="k">Microphone</span>
                    <span className="v">
                      {noMedia ? "Unavailable" : stream?.getAudioTracks()[0]?.label || "Default microphone"}
                    </span>
                  </span>
                </div>
              </div>

              <div className="ms-joinas">
                <span className="avatar xs" style={{ background: me?.avatar_color ?? "var(--blue-600)" }}>
                  {initials(me?.full_name, me?.email)}
                </span>
                <span>
                  Joining as <b>{name}</b>
                </span>
              </div>

              <div className="ms-join">
                {isWaiting ? (
                  <>
                    <div className="ms-waiting">
                      <span className="ms-spinner" />
                      Waiting for host to admit you…
                    </div>
                    <div className="ms-lobby-note">
                      <Icon name="shield-check" />
                      <span>This meeting has a lobby. The host has been notified you’re here.</span>
                    </div>
                  </>
                ) : (
                  <button className="btn btn-primary" onClick={handleJoin} disabled={join.isPending}>
                    <Icon name="video" />
                    Join now
                  </button>
                )}

                {noMedia ? (
                  <div className="ms-lobby-note">
                    <Icon name="shield-alert" />
                    <span>Camera and microphone need HTTPS — you can still join without media.</span>
                  </div>
                ) : null}
              </div>

              {/* host admit prompt — one row per waiting person */}
              {isHost && waiting.length > 0 ? (
                <div className="ms-admit-list" style={{ paddingLeft: 0, paddingRight: 0 }}>
                  {waiting.map((w) => (
                    <div className="ms-arow" key={w.id}>
                      <span
                        className="avatar sm"
                        style={{ background: w.profile?.avatar_color ?? "var(--amber-600)" }}
                      >
                        {initials(w.profile?.full_name, w.profile?.email)}
                      </span>
                      <span className="who">
                        <span className="n">
                          {w.profile?.full_name || w.profile?.email?.split("@")[0] || "Guest"}
                        </span>
                      </span>
                      <span className="acts">
                        <button
                          className="btn sm btn-primary"
                          disabled={admit.isPending}
                          onClick={() => admit.mutate({ meetingId: meeting.id, profileId: w.profile_id })}
                        >
                          <Icon name="check" />
                          Admit
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
