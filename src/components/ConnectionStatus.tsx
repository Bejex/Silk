"use client";

import { useRealtimeStatus } from "@/hooks/useRealtimeStatus";

/* Sidebar-footer resting form of the Realtime connection indicator. Mirrors the
 * live socket phase: Connected (calm "Live"), Reconnecting (amber pulse), Offline
 * (red, with a "live updates paused" hint). Styling lives in components.css (.conn). */

export function ConnectionStatus() {
  const { phase } = useRealtimeStatus();

  if (phase === "offline") {
    return (
      <div className="conn off conn-sb off">
        <span className="conn-dot" />
        <div>
          <span className="lab">Offline</span>
          <span className="hint">Live updates paused</span>
        </div>
      </div>
    );
  }

  if (phase === "reconnecting") {
    return (
      <div className="conn warn conn-sb warn">
        <span className="conn-dot" />
        <span className="lab">Reconnecting…</span>
      </div>
    );
  }

  return (
    <div className="conn ok conn-sb ok">
      <span className="conn-dot" />
      <span className="lab">Live</span>
    </div>
  );
}
