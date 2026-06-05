"use client";

import * as React from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase/client";

/* ------------------------------------------------------------------ *
 * useMeetingSignaling — a small P2P WebRTC MESH over Supabase Realtime
 * BROADCAST. One channel per meeting ('meeting:<roomName>'); every
 * participant tracks presence so the room learns its peers, then opens a
 * direct RTCPeerConnection to each other peer and exchanges SDP + ICE via
 * broadcast events addressed to a target peer id.
 *
 * Designed for small calls (<= ~6 peers): a full mesh of N peers is N*(N-1)/2
 * connections, which is fine at this size. No SFU, no reconnection backoff —
 * keep it focused and correct.
 *
 * SECURE CONTEXT: real getUserMedia / getDisplayMedia / WebRTC media only work
 * over HTTPS (or localhost). On a plain-HTTP LAN origin navigator.mediaDevices
 * is undefined; we feature-detect, raise a `noMedia` flag, and still join
 * signaling so the user appears present (audio/video just won't flow).
 *
 * Glare handling: to avoid both sides creating an offer at once we use the
 * "polite peer" convention by id comparison — the peer with the lexically
 * smaller id is the initiator (creates the offer); the other waits for it.
 * ------------------------------------------------------------------ */

const ICE_SERVERS: RTCIceServer[] = [
  // Public STUN helps NAT traversal over the internet. On a flat on-prem LAN
  // host candidates usually connect directly without it.
  { urls: "stun:stun.l.google.com:19302" },
];

export type RemotePeer = {
  id: string; // the peer's selfId
  stream: MediaStream | null;
  micOn: boolean;
  camOn: boolean;
  speaking?: boolean;
};

export type ConnectionQuality = "good" | "fair" | "poor" | "unknown";

export type MeetingSignaling = {
  localStream: MediaStream | null;
  peers: RemotePeer[];
  micOn: boolean;
  camOn: boolean;
  sharing: boolean;
  noMedia: boolean; // true when the browser/context can't grant media (insecure context, denied, no devices)
  hasCam: boolean; // a usable camera track was acquired
  hasMic: boolean; // a usable microphone track was acquired
  connectionQuality: ConnectionQuality;
  toggleMic: () => void;
  toggleCam: () => void;
  startShare: () => Promise<void>;
  stopShare: () => void;
  leave: () => void;
};

type SignalEvent =
  | { kind: "offer"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: "answer"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; from: string; to: string; candidate: RTCIceCandidateInit }
  // media-state announcements so remote tiles can show muted/cam-off without inspecting tracks
  | { kind: "state"; from: string; to: "all"; micOn: boolean; camOn: boolean };

type PeerEntry = {
  pc: RTCPeerConnection;
  stream: MediaStream;
  micOn: boolean;
  camOn: boolean;
  pendingCandidates: RTCIceCandidateInit[]; // ICE that arrived before remoteDescription was set
};

const isSecureMediaContext = (): boolean =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

// Try full A/V first, then degrade — a missing or busy camera shouldn't drop the
// user to no-media when a working microphone exists (and vice-versa).
async function acquireLocalMedia(): Promise<MediaStream | null> {
  const attempts: MediaStreamConstraints[] = [
    { audio: true, video: true },
    { audio: true, video: false },
    { audio: false, video: true },
  ];
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch {
      /* try the next, less-demanding constraint set */
    }
  }
  return null;
}

// Apply ICE candidates that arrived before the remote description was set. Adding a
// candidate with no remoteDescription throws and loses it, so we buffer then flush.
async function flushPendingCandidates(entry: PeerEntry): Promise<void> {
  for (const c of entry.pendingCandidates) {
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(c));
    } catch {
      /* ignore a bad/duplicate candidate */
    }
  }
  entry.pendingCandidates = [];
}

export function useMeetingSignaling(opts: {
  roomName: string | null;
  selfId: string | null;
  enabled: boolean;
}): MeetingSignaling {
  const { roomName, selfId, enabled } = opts;

  const [localStream, setLocalStream] = React.useState<MediaStream | null>(null);
  const [peers, setPeers] = React.useState<RemotePeer[]>([]);
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(true);
  const [sharing, setSharing] = React.useState(false);
  const [noMedia, setNoMedia] = React.useState(false);
  const [hasCam, setHasCam] = React.useState(false);
  const [hasMic, setHasMic] = React.useState(false);
  const [connectionQuality, setConnectionQuality] = React.useState<ConnectionQuality>("unknown");

  // --- mutable refs (the signaling machinery lives outside React state) ---
  const channelRef = React.useRef<RealtimeChannel | null>(null);
  const subscribedRef = React.useRef(false); // true once we've joined the realtime room
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const cameraTrackRef = React.useRef<MediaStreamTrack | null>(null); // original cam track, kept across screen-share
  const screenStreamRef = React.useRef<MediaStream | null>(null);
  const peersRef = React.useRef(new Map<string, PeerEntry>());
  // Last-known mic/cam state per peer id — recorded even before that peer's
  // RTCPeerConnection exists, so a `state` event that races ahead of the offer
  // isn't lost (it's applied when the peer entry is created). Broadcast ordering
  // is not guaranteed, so we cannot rely on offer-before-state.
  const peerStateRef = React.useRef(new Map<string, { micOn: boolean; camOn: boolean }>());
  const micOnRef = React.useRef(micOn);
  const camOnRef = React.useRef(camOn);
  micOnRef.current = micOn;
  camOnRef.current = camOn;

  // Reflect the peers map into render-friendly state.
  const syncPeerState = React.useCallback(() => {
    setPeers(
      [...peersRef.current.entries()].map(([id, e]) => ({
        id,
        stream: e.stream,
        micOn: e.micOn,
        camOn: e.camOn,
      })),
    );
  }, []);

  // Broadcast a signal addressed to a peer (or "all").
  const send = React.useCallback((ev: SignalEvent) => {
    channelRef.current?.send({ type: "broadcast", event: "signal", payload: ev });
  }, []);

  // Aggregate the connection-quality badge across ALL peers (not last-writer-wins):
  // any failed → poor, any disconnected → fair, otherwise (connected/connecting, or
  // alone in the room) → good. Before we've joined the room it stays "Connecting…".
  const recomputeConnectionQuality = React.useCallback(() => {
    const states = [...peersRef.current.values()].map((e) => e.pc.connectionState);
    let q: ConnectionQuality;
    if (states.length === 0) q = subscribedRef.current ? "good" : "unknown";
    else if (states.some((s) => s === "failed")) q = "poor";
    else if (states.some((s) => s === "disconnected")) q = "fair";
    else q = "good";
    setConnectionQuality(q);
  }, []);

  // Create (or return existing) RTCPeerConnection for a peer. `initiator` decides
  // who creates the offer once both sides are present (polite-peer by id compare).
  const ensurePeer = React.useCallback(
    (peerId: string, initiator: boolean): PeerEntry => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const remoteStream = new MediaStream();
      // Seed mic/cam from any state we already heard for this peer (a `state`
      // event can arrive before its offer), defaulting to on.
      const known = peerStateRef.current.get(peerId);
      const entry: PeerEntry = {
        pc,
        stream: remoteStream,
        micOn: known?.micOn ?? true,
        camOn: known?.camOn ?? true,
        pendingCandidates: [],
      };
      peersRef.current.set(peerId, entry);

      // Push our local tracks so the peer receives our media.
      const local = localStreamRef.current;
      if (local) local.getTracks().forEach((t) => pc.addTrack(t, local));

      pc.ontrack = (e) => {
        e.streams[0]?.getTracks().forEach((t) => {
          if (!remoteStream.getTracks().some((x) => x.id === t.id)) remoteStream.addTrack(t);
        });
        syncPeerState();
      };

      pc.onicecandidate = (e) => {
        // Drop candidates for a peer we've already torn down.
        if (e.candidate && selfId && peersRef.current.has(peerId)) {
          send({ kind: "ice", from: selfId, to: peerId, candidate: e.candidate.toJSON() });
        }
      };

      pc.onconnectionstatechange = () => {
        const st = pc.connectionState;
        if (st === "failed" || st === "closed") {
          // Drop a dead peer; presence sync will re-add it if it's actually still around.
          closePeer(peerId); // recomputes connection quality
        } else {
          recomputeConnectionQuality();
        }
      };

      if (initiator && selfId) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            send({ kind: "offer", from: selfId, to: peerId, sdp: offer });
            // The answerer announces its state on answer; as the initiator we must
            // too, so a peer joining toward us with mic/cam already off renders the
            // camera-off avatar instead of assuming the default (on) state.
            send({ kind: "state", from: selfId, to: "all", micOn: micOnRef.current, camOn: camOnRef.current });
          })
          .catch(() => {});
      }

      syncPeerState();
      return entry;
    },
    // closePeer is defined below but stable; selfId/send/syncPeerState are stable refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selfId, send, syncPeerState],
  );

  const closePeer = React.useCallback(
    (peerId: string) => {
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      try {
        entry.pc.close();
      } catch {
        // already closed
      }
      peersRef.current.delete(peerId);
      peerStateRef.current.delete(peerId); // keep the state cache in sync; no leak, no stale re-seed on rejoin
      // Re-derive the badge from whoever's left (back to "good" when alone again).
      recomputeConnectionQuality();
      syncPeerState();
    },
    [syncPeerState, recomputeConnectionQuality],
  );

  // Handle an inbound signal from the broadcast channel.
  const handleSignal = React.useCallback(
    async (ev: SignalEvent) => {
      if (!selfId) return;
      if (ev.kind === "state") {
        if (ev.from === selfId) return;
        // Record unconditionally — broadcast ordering isn't guaranteed, so a state
        // event may arrive before this peer's offer/PeerEntry exists. ensurePeer
        // seeds from here when the entry is later created.
        peerStateRef.current.set(ev.from, { micOn: ev.micOn, camOn: ev.camOn });
        const entry = peersRef.current.get(ev.from);
        if (entry) {
          entry.micOn = ev.micOn;
          entry.camOn = ev.camOn;
          syncPeerState();
        }
        return;
      }
      if (ev.to !== selfId) return; // addressed to someone else

      // The non-initiator only builds its PC when the offer arrives.
      const initiator = selfId < ev.from;
      const entry = ensurePeer(ev.from, initiator);
      const pc = entry.pc;

      try {
        if (ev.kind === "offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
          await flushPendingCandidates(entry);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send({ kind: "answer", from: selfId, to: ev.from, sdp: answer });
          // Tell the new peer our current mic/cam state.
          send({ kind: "state", from: selfId, to: "all", micOn: micOnRef.current, camOn: camOnRef.current });
        } else if (ev.kind === "answer") {
          await pc.setRemoteDescription(new RTCSessionDescription(ev.sdp));
          await flushPendingCandidates(entry);
        } else if (ev.kind === "ice") {
          // Buffer candidates that arrive before the remote description is set;
          // addIceCandidate would otherwise throw and the candidate would be lost.
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(ev.candidate));
          } else {
            entry.pendingCandidates.push(ev.candidate);
          }
        }
      } catch {
        // Drop malformed / out-of-order signals rather than crashing the call.
      }
    },
    [selfId, ensurePeer, send, syncPeerState],
  );

  const handleSignalRef = React.useRef(handleSignal);
  handleSignalRef.current = handleSignal;

  // --- main lifecycle: acquire media, join channel, drive presence -> peers ---
  React.useEffect(() => {
    if (!enabled || !roomName || !selfId) return;
    let cancelled = false;
    const sb = getSupabaseBrowser();

    const start = async () => {
      // 1) Acquire local media (feature-detected, degrading A/V → audio-only →
      //    video-only). On total failure, join signaling anyway so the user appears.
      if (isSecureMediaContext()) {
        const stream = await acquireLocalMedia();
        if (cancelled) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }
        if (stream) {
          localStreamRef.current = stream;
          cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
          setLocalStream(stream);
        } else {
          setNoMedia(true);
        }
        // Reflect what we actually got (e.g. audio-only when there's no camera) so the
        // controls and the mic/cam state we announce to peers stay truthful. Set the
        // refs too so the first peer connection announces the correct state.
        const hasVid = !!stream && stream.getVideoTracks().length > 0;
        const hasAud = !!stream && stream.getAudioTracks().length > 0;
        setHasCam(hasVid);
        setHasMic(hasAud);
        camOnRef.current = hasVid;
        micOnRef.current = hasAud;
        setCamOn(hasVid);
        setMicOn(hasAud);
      } else if (!cancelled) {
        setNoMedia(true);
        camOnRef.current = false;
        micOnRef.current = false;
        setCamOn(false);
        setMicOn(false);
      }
      if (cancelled) return;

      // 2) Join the broadcast + presence channel for this room.
      const ch = sb.channel(`meeting:${roomName}`, {
        config: { broadcast: { self: false }, presence: { key: selfId } },
      });
      channelRef.current = ch;

      ch.on("broadcast", { event: "signal" }, (msg) => {
        void handleSignalRef.current(msg.payload as SignalEvent);
      });

      // Presence sync tells us the full peer set. We open a connection to peers whose
      // id is greater than ours (we initiate); smaller-id peers initiate toward us.
      ch.on("presence", { event: "sync" }, () => {
        const state = ch.presenceState();
        const present = new Set(Object.keys(state));
        present.delete(selfId);
        present.forEach((peerId) => {
          if (!peersRef.current.has(peerId) && selfId < peerId) {
            ensurePeer(peerId, true);
          }
        });
        // Tear down peers that have left.
        [...peersRef.current.keys()].forEach((peerId) => {
          if (!present.has(peerId)) closePeer(peerId);
        });
      });

      ch.on("presence", { event: "leave" }, ({ key }) => {
        if (key && key !== selfId) closePeer(key);
      });

      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          subscribedRef.current = true;
          ch.track({ id: selfId, joinedAt: Date.now() });
          // We've joined the room — leave the "Connecting…" state. If we're alone
          // no peer connection ever fires onconnectionstatechange, so without this
          // it would show "Connecting…" forever. Per-peer states still refine it.
          recomputeConnectionQuality();
        }
      });
    };

    void start();

    return () => {
      cancelled = true;
      subscribedRef.current = false;
      // Close every peer connection.
      [...peersRef.current.keys()].forEach((id) => closePeer(id));
      peersRef.current.clear();
      peerStateRef.current.clear();
      // Stop all local + screen tracks.
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current = null;
      cameraTrackRef.current = null;
      // Remove the channel.
      const ch = channelRef.current;
      channelRef.current = null;
      if (ch) sb.removeChannel(ch);
    };
    // ensurePeer / closePeer are stable callbacks; we intentionally key only on the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, roomName, selfId]);

  // --- controls ---

  const announceState = React.useCallback(
    (nextMic: boolean, nextCam: boolean) => {
      if (selfId) send({ kind: "state", from: selfId, to: "all", micOn: nextMic, camOn: nextCam });
    },
    [selfId, send],
  );

  const toggleMic = React.useCallback(() => {
    const tracks = localStreamRef.current?.getAudioTracks() ?? [];
    if (tracks.length === 0) return; // nothing to toggle without a microphone
    const next = !micOnRef.current;
    tracks.forEach((t) => (t.enabled = next));
    setMicOn(next);
    announceState(next, camOnRef.current);
  }, [announceState]);

  const toggleCam = React.useCallback(() => {
    const tracks = localStreamRef.current?.getVideoTracks() ?? [];
    if (tracks.length === 0) return; // nothing to toggle without a camera
    const next = !camOnRef.current;
    tracks.forEach((t) => (t.enabled = next));
    setCamOn(next);
    announceState(micOnRef.current, next);
  }, [announceState]);

  // Replace the outgoing video track on every peer's sender (renegotiation-free swap).
  const replaceVideoTrackOnPeers = React.useCallback((track: MediaStreamTrack | null) => {
    peersRef.current.forEach((entry) => {
      const sender = entry.pc.getSenders().find((s) => s.track?.kind === "video");
      if (sender) sender.replaceTrack(track).catch(() => {});
    });
  }, []);

  const startShare = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) return;
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const screenTrack = screen.getVideoTracks()[0];
      if (!screenTrack) return;
      // Screen share and the camera toggle are independent: an active share always
      // transmits, regardless of whether the camera was on or off when it started.
      screenStreamRef.current = screen;
      replaceVideoTrackOnPeers(screenTrack);
      // Reflect the share in the local preview by swapping the local stream's video track.
      const local = localStreamRef.current;
      if (local) {
        local.getVideoTracks().forEach((t) => local.removeTrack(t));
        local.addTrack(screenTrack);
        setLocalStream(new MediaStream(local.getTracks()));
      }
      setSharing(true);
      // When the user ends the share from the browser UI, revert.
      screenTrack.onended = () => stopShare();
    } catch {
      // user cancelled the picker — no-op
    }
    // stopShare is stable below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replaceVideoTrackOnPeers]);

  const stopShare = React.useCallback(() => {
    const cam = cameraTrackRef.current;
    // Restore the camera with the enabled state matching the current cam toggle.
    if (cam) cam.enabled = camOnRef.current;
    replaceVideoTrackOnPeers(cam);
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    const local = localStreamRef.current;
    if (local) {
      local.getVideoTracks().forEach((t) => local.removeTrack(t));
      if (cam) local.addTrack(cam);
      setLocalStream(new MediaStream(local.getTracks()));
    }
    setSharing(false);
  }, [replaceVideoTrackOnPeers]);

  const leave = React.useCallback(() => {
    subscribedRef.current = false;
    [...peersRef.current.keys()].forEach((id) => closePeer(id));
    peersRef.current.clear();
    peerStateRef.current.clear();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current = null;
    cameraTrackRef.current = null;
    setLocalStream(null);
    setPeers([]);
    const ch = channelRef.current;
    channelRef.current = null;
    if (ch) getSupabaseBrowser().removeChannel(ch);
  }, [closePeer]);

  return {
    localStream,
    peers,
    micOn,
    camOn,
    sharing,
    noMedia,
    hasCam,
    hasMic,
    connectionQuality,
    toggleMic,
    toggleCam,
    startShare,
    stopShare,
    leave,
  };
}
