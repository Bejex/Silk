"use client";

import * as React from "react";

/* Module-level store for the latest Supabase channel status string. The realtime
 * hooks push status updates here from their .subscribe() callbacks; any component
 * can read the current status (and a derived connection phase) via
 * useRealtimeStatus. The visual indicator lives in <ConnectionStatus />. */

export type ConnectionPhase = "connected" | "reconnecting" | "offline";

type Snapshot = { status: string; connected: boolean; phase: ConnectionPhase };

let currentStatus = "CLOSED";
let online = typeof navigator !== "undefined" ? navigator.onLine : true;
const listeners = new Set<() => void>();

/* useSyncExternalStore requires a referentially-stable snapshot: returning a fresh
 * object on every getSnapshot call drives an infinite render loop. We cache the
 * snapshot and only rebuild it when status or online actually changes. */
let snapshot: Snapshot = computeSnapshot();

function computeSnapshot(): Snapshot {
  const phase: ConnectionPhase = !online
    ? "offline"
    : currentStatus === "SUBSCRIBED"
    ? "connected"
    : "reconnecting";
  return { status: currentStatus, connected: currentStatus === "SUBSCRIBED", phase };
}

function refresh(): void {
  snapshot = computeSnapshot();
  listeners.forEach((l) => l());
}

export function setRealtimeStatus(status: string): void {
  if (status === currentStatus) return;
  currentStatus = status;
  refresh();
}

/* Track browser connectivity once at module load. navigator.onLine flipping to
 * false means Realtime can't possibly be live, so we surface the Offline phase. */
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (online) return;
    online = true;
    refresh();
  });
  window.addEventListener("offline", () => {
    if (!online) return;
    online = false;
    refresh();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Snapshot {
  return snapshot;
}

const serverSnapshot: Snapshot = {
  status: "CLOSED",
  connected: false,
  phase: "reconnecting",
};

function getServerSnapshot(): Snapshot {
  return serverSnapshot;
}

export function useRealtimeStatus(): Snapshot {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
