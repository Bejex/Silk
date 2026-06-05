"use client";

import * as React from "react";

// One pinned conversation and whether its floating window is minimized to a bubble.
export type PinnedChat = { id: string; collapsed: boolean };

const STORAGE_KEY = "orbit-pinned-chats";

interface PinnedChatsValue {
  pinned: PinnedChat[];
  pin: (id: string) => void; // pin (append, expanded); no-op if already pinned
  unpin: (id: string) => void;
  open: (id: string) => void; // bring to front + expand (clicking a collapsed bubble)
  collapse: (id: string) => void; // minimize a window back to a bubble
  isPinned: (id: string) => boolean;
}

const PinnedChatsContext = React.createContext<PinnedChatsValue>({
  pinned: [],
  pin: () => {},
  unpin: () => {},
  open: () => {},
  collapse: () => {},
  isPinned: () => false,
});

// Parse + validate persisted state, dropping anything malformed so a corrupt
// localStorage entry can never crash the dock.
function readStored(): PinnedChat[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x: unknown): x is PinnedChat =>
          !!x && typeof (x as PinnedChat).id === "string" && typeof (x as PinnedChat).collapsed === "boolean",
      )
      .map((x) => ({ id: x.id, collapsed: x.collapsed }));
  } catch {
    return [];
  }
}

function writeStored(list: PinnedChat[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

/* Holds the set of pinned conversations for the Messenger-style dock. Mounted
 * around the whole app shell so the conversation header, the Messages rail rows,
 * and the dock itself all read/write the same set.
 *
 * Persistence is write-on-mutate: only the user actions below write to
 * localStorage, and hydration is strictly read-only. That ordering matters —
 * an earlier effect-based persist clobbered saved pins with the initial empty
 * array on every fresh mount (so a pin vanished the moment you changed pages).
 * Keeping writes inside the actions makes a fresh mount incapable of overwriting
 * saved state. A `ref` mirrors the list so each action computes its next value
 * from the latest committed state even when several fire in one tick. */
export function PinnedChatsProvider({ children }: { children: React.ReactNode }) {
  // Starts empty so server and first client render match (no hydration mismatch);
  // the real set is read from localStorage in the mount effect below.
  const [pinned, setPinned] = React.useState<PinnedChat[]>([]);
  const ref = React.useRef<PinnedChat[]>(pinned);

  React.useEffect(() => {
    const stored = readStored();
    if (stored.length) {
      ref.current = stored;
      setPinned(stored);
    }
  }, []);

  // Commit a new list: keep the ref + state in sync and persist (a user action).
  const apply = React.useCallback((next: PinnedChat[]) => {
    ref.current = next;
    writeStored(next);
    setPinned(next);
  }, []);

  const pin = React.useCallback(
    (id: string) => {
      if (ref.current.some((p) => p.id === id)) return;
      apply([...ref.current, { id, collapsed: false }]);
    },
    [apply],
  );
  const unpin = React.useCallback(
    (id: string) => apply(ref.current.filter((p) => p.id !== id)),
    [apply],
  );
  // Move to the end (most-recent) and expand, so a clicked bubble always lands in
  // the visible window set even when the open-window cap had pushed it to a bubble.
  const open = React.useCallback(
    (id: string) => apply([...ref.current.filter((p) => p.id !== id), { id, collapsed: false }]),
    [apply],
  );
  const collapse = React.useCallback(
    (id: string) => apply(ref.current.map((p) => (p.id === id ? { ...p, collapsed: true } : p))),
    [apply],
  );
  const isPinned = React.useCallback((id: string) => pinned.some((p) => p.id === id), [pinned]);

  const value = React.useMemo(
    () => ({ pinned, pin, unpin, open, collapse, isPinned }),
    [pinned, pin, unpin, open, collapse, isPinned],
  );

  return <PinnedChatsContext.Provider value={value}>{children}</PinnedChatsContext.Provider>;
}

export const usePinnedChats = () => React.useContext(PinnedChatsContext);
