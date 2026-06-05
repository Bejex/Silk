"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useMeeting } from "@/hooks/queries";
import { useRealtimeMeeting } from "@/hooks/realtime";
import { useAdmitParticipant, useLeaveMeeting } from "@/hooks/mutations";
import { useMeetingSignaling, type RemotePeer } from "@/hooks/meetingSignaling";
import "@/styles/screens/meeting.css";

/* ------------------------------------------------------------------ *
 * MeetingRoom — the full-screen overlay (above the app shell) for a live
 * call. Ported from the "Orbit Meeting Room" design (.scr-mr / .mr-*):
 * a top strip (title · elapsed · connection · collapse-to-PiP), a video
 * grid that reflows by participant count (1:1 → two tiles, 3–6 → grid,
 * screen-share → shared stage + filmstrip + draggable self-view), a
 * floating control bar, and a collapsible People panel (host admits from
 * the Waiting section). Wired to useMeetingSignaling for real P2P media.
 *
 * The design renders .mr as a 600px framed card; as a live overlay we make
 * the root .scr-mr fixed + full-screen via inline style and portal it onto
 * document.body so it sits above everything. Media is feature-detected in
 * the signaling hook (noMedia=true in an insecure context) — we surface a
 * small in-UI note and fall back to the camera-off avatar tile.
 * ------------------------------------------------------------------ */

type Props = {
  meetingId: string;
  onClose: () => void;
};

// A profile-lite shape used for name/avatar rendering of admitted/waiting rows.
type Person = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
} | null;

const CONN_LABEL: Record<string, string> = {
  good: "Strong",
  fair: "Fair",
  poor: "Poor",
  unknown: "Connecting…",
};

// Binds a MediaStream to a <video> element. A ref callback (not a ref+effect) so
// the stream binds the moment the element mounts — including when a tile remounts
// the <video> after the camera is toggled back on — and rebinds when the stream
// identity changes.
function useStreamVideo(stream: MediaStream | null) {
  return React.useCallback(
    (el: HTMLVideoElement | null) => {
      if (el && el.srcObject !== stream) el.srcObject = stream;
    },
    [stream],
  );
}

function elapsedLabel(startedAt: string | null): string {
  if (!startedAt) return "00:00";
  const secs = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// One remote participant tile. Shows the remote video when present, falls back
// to the camera-off avatar art when their camera is off (or no stream yet).
function RemoteTile({
  peer,
  person,
  small,
}: {
  peer: RemotePeer;
  person: Person;
  small?: boolean;
}) {
  const videoRef = useStreamVideo(peer.stream);
  const hasVideo = peer.camOn && !!peer.stream && peer.stream.getVideoTracks().length > 0;
  const name = person?.full_name || person?.email?.split("@")[0] || "Guest";
  const cls = [
    "tile",
    small ? "sm" : "",
    peer.speaking ? "speaking" : "",
    peer.micOn ? "" : "muted",
    hasVideo ? "" : "camoff",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls}>
      {/* Always-mounted media sink: keeps remote AUDIO playing even when their
          camera is off (the .camoff class hides the video via visibility:hidden,
          which — unlike display:none — keeps the media pipeline active), and lets
          the camera reappear instantly when they toggle it back on. */}
      <video className="feed" ref={videoRef} autoPlay playsInline />
      {hasVideo ? null : (
        <div className="camoff-art">
          <span className="avatar" style={{ background: person?.avatar_color ?? "var(--slate-500)" }}>
            {initials(person?.full_name, person?.email)}
          </span>
        </div>
      )}
      <span className="mutedflag">
        <Icon name="mic-off" />
      </span>
      <span className="nameplate">
        <Icon name={peer.micOn ? "mic" : "mic-off"} className={`micic${peer.micOn ? "" : " muted"}`} />
        <span className="nm">{name}</span>
      </span>
    </div>
  );
}

// The local self tile (mirrored). Renders the local camera/screen stream, or the
// camera-off avatar fallback when the camera is off / no media is available.
function SelfTile({
  stream,
  micOn,
  camOn,
  noMedia,
  me,
  variant,
  tileRef,
  style,
  onPointerDown,
}: {
  stream: MediaStream | null;
  micOn: boolean;
  camOn: boolean;
  noMedia: boolean;
  me: Person;
  variant: "tile" | "selfview" | "filmstrip";
  tileRef?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const videoRef = useStreamVideo(stream);
  const hasVideo = camOn && !noMedia && !!stream && stream.getVideoTracks().length > 0;
  const cls = [
    variant === "selfview" ? "selfview tile" : "tile",
    variant === "filmstrip" ? "sm" : "",
    micOn ? "" : "muted",
    hasVideo ? "" : "camoff",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={tileRef}
      className={cls}
      data-local
      data-draggable={variant === "selfview" ? "" : undefined}
      style={style}
      onPointerDown={onPointerDown}
    >
      {variant === "selfview" ? <span className="grip" /> : null}
      {/* Always-mounted (muted) self video so the camera reappears instantly on
          toggle; the .camoff class hides it when the cam is off. Mirror only the
          camera self-view (variant "tile"); the selfview PiP shows the shared
          screen during a screen-share and must NOT be mirrored. */}
      <video
        className="feed"
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={variant === "tile" ? { transform: "scaleX(-1)" } : undefined}
      />
      {hasVideo ? null : (
        <div className="camoff-art">
          <span className="avatar" style={{ background: me?.avatar_color ?? "var(--blue-600)" }}>
            {initials(me?.full_name, me?.email)}
          </span>
        </div>
      )}
      <span className="mutedflag">
        <Icon name="mic-off" />
      </span>
      <span className="nameplate">
        <Icon name={micOn ? "mic" : "mic-off"} className={`micic${micOn ? "" : " muted"}`} />
        <span className="nm">You</span>
        {variant === "tile" ? <span className="you">YOU</span> : null}
      </span>
    </div>
  );
}

export default function MeetingRoom({ meetingId, onClose }: Props) {
  const { data } = useMeeting(meetingId);
  useRealtimeMeeting(meetingId);
  const leaveMeeting = useLeaveMeeting();
  const admit = useAdmitParticipant();

  const meeting = data?.meeting ?? null;
  const myId = data?.myId ?? null;
  const isHost = data?.myRole === "host";

  const signaling = useMeetingSignaling({
    roomName: meeting?.room_name ?? null,
    selfId: myId,
    enabled: !!meeting && meeting.status === "live",
  });

  const [panelOpen, setPanelOpen] = React.useState(false);

  // Live elapsed timer — ticks every second off the meeting's started_at.
  const [, force] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    const t = setInterval(force, 1000);
    return () => clearInterval(t);
  }, []);

  // Resolve admitted participants' profiles so remote tiles + the People panel
  // can label each peer by name. Keyed by profile_id.
  const personById = React.useMemo(() => {
    const m = new Map<string, Person>();
    (data?.participants ?? []).forEach((p) => m.set(p.profile_id, p.profile));
    return m;
  }, [data?.participants]);

  // Map signaling peers (keyed by selfId = profile_id) to their resolved profiles.
  const remotePeers = signaling.peers;
  const me = myId ? personById.get(myId) ?? null : null;

  // Total people on the call (me + connected peers), used for the People pip.
  const peopleCount = remotePeers.length + 1;

  // Draggable self-view position during screen-share (clamped within the stage).
  const selfRef = React.useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = React.useState<{ x: number; y: number } | null>(null);
  const onSelfPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = selfRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offX = e.clientX - rect.left;
    const offY = e.clientY - rect.top;
    const move = (ev: PointerEvent) => {
      setDrag({ x: ev.clientX - offX, y: ev.clientY - offY });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const handleLeave = () => {
    signaling.leave();
    if (meeting) leaveMeeting.mutate({ meetingId: meeting.id });
    onClose();
  };

  if (!meeting) return null;

  const titlePrefix = meeting.kind === "huddle" ? "Huddle" : meeting.title ? "Scheduled" : "Meeting";
  const conn = signaling.connectionQuality;
  const connOk = conn === "good";
  const connPoor = conn === "poor" || conn === "fair";
  const sharing = signaling.sharing;
  const waiting = data?.waiting ?? [];

  const overlay = (
    <div
      className="scr-mr"
      style={{ position: "fixed", inset: 0, zIndex: 1000 }}
      role="dialog"
      aria-label="Meeting room"
    >
      <section className="mr" data-mr style={{ height: "100%" }}>
        <header className="mr-top">
          <div className="mr-titles">
            <span className="mr-title">
              <span className="pfx">{titlePrefix} ·</span> {meeting.title || "Live call"}
            </span>
          </div>
          <span className="mr-elapsed">
            <span className="rec" />
            {elapsedLabel(meeting.started_at)}
          </span>
          <span className="spacer" />
          <span className={`mr-conn ${connOk ? "ok" : connPoor ? "poor" : ""}`}>
            <Icon name={connOk ? "signal" : connPoor ? "signal-low" : "signal-medium"} />
            {CONN_LABEL[conn]}
          </span>
          <button
            className="btn icon btn-ghost"
            aria-label="Collapse to picture-in-picture"
            onClick={onClose}
          >
            <Icon name="picture-in-picture-2" />
          </button>
        </header>

        <div className={`mr-stage${sharing ? " sharing" : ""}`}>
          {sharing ? (
            // ---- screen-share layout: shared stage + filmstrip + draggable self-view ----
            <>
              <div className="share-wrap">
                <div className="share-stage">
                  <span className="share-badge">
                    <Icon name="monitor-up" />
                    You are sharing
                  </span>
                  <SelfShareStage stream={signaling.localStream} />
                </div>
                <div className="filmstrip">
                  {remotePeers.map((peer) => (
                    <RemoteTile key={peer.id} peer={peer} person={personById.get(peer.id) ?? null} small />
                  ))}
                </div>
              </div>

              <SelfTile
                stream={signaling.localStream}
                micOn={signaling.micOn}
                camOn={signaling.camOn}
                noMedia={signaling.noMedia}
                me={me}
                variant="selfview"
                tileRef={selfRef}
                onPointerDown={onSelfPointerDown}
                style={
                  drag
                    ? { left: drag.x, top: drag.y, right: "auto", bottom: "auto", position: "fixed" }
                    : undefined
                }
              />
            </>
          ) : (
            // ---- grid layout: solo (full stage), 1:1 (two tiles), or 3–6 grid ----
            <div className={`mr-grid ${peopleCount === 1 ? "solo" : peopleCount === 2 ? "one" : "quad"}`}>
              {remotePeers.map((peer) => (
                <RemoteTile key={peer.id} peer={peer} person={personById.get(peer.id) ?? null} />
              ))}
              <SelfTile
                stream={signaling.localStream}
                micOn={signaling.micOn}
                camOn={signaling.camOn}
                noMedia={signaling.noMedia}
                me={me}
                variant="tile"
              />
            </div>
          )}

          {/* ---- collapsible People panel (admitted + waiting/admit) ---- */}
          {panelOpen ? (
            <aside className="mr-panel" data-panel>
              <div className="mr-panel-head">
                <span className="t">People</span>
                <span className="badge block">{peopleCount}</span>
                <span className="spacer" />
                <button
                  className="btn icon btn-ghost"
                  aria-label="Close panel"
                  onClick={() => setPanelOpen(false)}
                >
                  <Icon name="x" />
                </button>
              </div>
              <div className="mr-plist">
                {/* me */}
                <PersonRow
                  person={me}
                  youLabel
                  host={isHost}
                  micOn={signaling.micOn}
                  camOn={signaling.camOn}
                />
                {/* connected peers */}
                {remotePeers.map((peer) => (
                  <PersonRow
                    key={peer.id}
                    person={personById.get(peer.id) ?? null}
                    micOn={peer.micOn}
                    camOn={peer.camOn}
                  />
                ))}

                {/* waiting — host sees Admit */}
                {waiting.length > 0 ? (
                  <>
                    <div className="mr-panel-head" style={{ borderBottom: "none", paddingBottom: 4 }}>
                      <span className="t" style={{ fontSize: "var(--t-sm)" }}>
                        Waiting
                      </span>
                      <span className="badge wait">{waiting.length}</span>
                    </div>
                    {waiting.map((w) => (
                      <div className="prow" key={w.id}>
                        <span
                          className="avatar sm"
                          style={{ background: w.profile?.avatar_color ?? "var(--slate-500)" }}
                        >
                          {initials(w.profile?.full_name, w.profile?.email)}
                        </span>
                        <div className="who">
                          <span className="nm">
                            {w.profile?.full_name || w.profile?.email?.split("@")[0] || "Guest"}
                          </span>
                        </div>
                        {isHost ? (
                          <span className="pstate">
                            <button
                              className="btn sm btn-primary"
                              disabled={admit.isPending}
                              onClick={() => admit.mutate({ meetingId: meeting.id, profileId: w.profile_id })}
                            >
                              <Icon name="check" />
                              Admit
                            </button>
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </>
                ) : null}
              </div>
            </aside>
          ) : null}

          {/* ---- floating control bar ---- */}
          <div className="mr-controls" data-controls>
            <button
              className={`mr-btn${signaling.micOn ? "" : " off"}`}
              onClick={signaling.toggleMic}
              disabled={!signaling.hasMic}
            >
              <Icon name={signaling.micOn ? "mic" : "mic-off"} />
              <span className="lab">{signaling.micOn ? "Mic" : "Muted"}</span>
            </button>
            <button
              className={`mr-btn${signaling.camOn ? "" : " off"}`}
              onClick={signaling.toggleCam}
              disabled={!signaling.hasCam || signaling.sharing}
            >
              <Icon name={signaling.camOn ? "video" : "video-off"} />
              <span className="lab">Camera</span>
            </button>
            <div className="sep" />
            <button
              className={`mr-btn${sharing ? " active" : ""}`}
              onClick={() => (sharing ? signaling.stopShare() : void signaling.startShare())}
              disabled={signaling.noMedia}
            >
              <Icon name="monitor-up" />
              <span className="lab">{sharing ? "Sharing" : "Share"}</span>
            </button>
            <button
              className={`mr-btn${panelOpen ? " active" : ""}`}
              onClick={() => setPanelOpen((v) => !v)}
            >
              <Icon name="users" />
              <span className="count">{peopleCount}</span>
              <span className="lab">People</span>
            </button>
            <div className="sep" />
            <button className="mr-leave" onClick={handleLeave} disabled={leaveMeeting.isPending}>
              <Icon name="phone-off" />
              Leave
            </button>
          </div>

          {/* insecure-context / no-media note, surfaced inline */}
          {signaling.noMedia ? (
            <div className="ms-lobby-note" style={{ position: "absolute", left: 18, bottom: 18, zIndex: 9, maxWidth: 320 }}>
              <Icon name="shield-alert" />
              <span>Camera and microphone need HTTPS — you have joined without media.</span>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(overlay, document.body);
}

// A People-panel row (.prow) — avatar + name (+ Host tag, You) + mic/cam state.
function PersonRow({
  person,
  youLabel,
  host,
  micOn,
  camOn,
}: {
  person: Person;
  youLabel?: boolean;
  host?: boolean;
  micOn: boolean;
  camOn: boolean;
}) {
  const name = person?.full_name || person?.email?.split("@")[0] || "Guest";
  return (
    <div className="prow">
      <span className="avatar sm" style={{ background: person?.avatar_color ?? "var(--slate-500)" }}>
        {initials(person?.full_name, person?.email)}
      </span>
      <div className="who">
        <span className="nm">
          {name}
          {youLabel ? " (You)" : ""}
        </span>
        {host ? <span className="host">Host</span> : null}
      </div>
      <div className="pstate">
        <span className={`si${micOn ? "" : " off"}`}>
          <Icon name={micOn ? "mic" : "mic-off"} />
        </span>
        <span className={`si${camOn ? "" : " off"}`}>
          <Icon name={camOn ? "video" : "video-off"} />
        </span>
      </div>
    </div>
  );
}

// The shared-screen primary stage video (the local screen-share stream).
function SelfShareStage({ stream }: { stream: MediaStream | null }) {
  const ref = useStreamVideo(stream);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", background: "#000" }}
    />
  );
}
