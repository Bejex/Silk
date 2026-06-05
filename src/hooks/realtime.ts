"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { qk } from "@/lib/keys";
import { useMe } from "@/hooks/queries";
import { setRealtimeStatus } from "./useRealtimeStatus";

/* ------------------------------------------------------------------ *
 * Realtime hooks. Each owns exactly ONE Supabase channel, subscribes in
 * an effect and removes the channel on cleanup. Change events are RLS-gated
 * server-side, so a subscriber only receives rows its policies allow — these
 * hooks just translate "something changed" into TanStack Query invalidations.
 *
 * Strict-mode safety: the effect creates the channel, subscribes, and the
 * cleanup removes it. A double-invoke (mount → cleanup → mount) tears the
 * first channel down before the second is created, so we never end up with
 * two live subscriptions for the same id.
 * ------------------------------------------------------------------ */

/* Live messages for one open conversation. On any INSERT/UPDATE to that
 * conversation's messages, refresh the thread AND the conversations list (so the
 * rail preview + unread counts stay current). No-op when conversationId is null. */
export function useRealtimeMessages(conversationId: string | null): void {
  const qc = useQueryClient();

  React.useEffect(() => {
    if (!conversationId) return;
    const sb = getSupabaseBrowser();
    const ch: RealtimeChannel = sb
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message", filter: `conversation_id=eq.${conversationId}` },
        () => {
          qc.invalidateQueries({ queryKey: qk.messages(conversationId) });
          qc.invalidateQueries({ queryKey: qk.conversations });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "message", filter: `conversation_id=eq.${conversationId}` },
        () => {
          qc.invalidateQueries({ queryKey: qk.messages(conversationId) });
          qc.invalidateQueries({ queryKey: qk.conversations });
        },
      );
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [conversationId, qc]);
}

/* Live conversation list. INSERT/UPDATE on conversation or conversation_member
 * (RLS scopes the stream to me) invalidates the conversations query, keeping the
 * Messages rail + sidebar unread badge live. Keeps ONE channel. */
export function useRealtimeConversations(enabled = true): void {
  const qc = useQueryClient();
  // Unique per hook instance: the Sidebar and MessagesView both mount this, and two
  // same-named channels on one client collide. A per-instance suffix keeps them independent.
  const uid = React.useId();

  React.useEffect(() => {
    if (!enabled) return;
    const sb = getSupabaseBrowser();
    const invalidate = () => qc.invalidateQueries({ queryKey: qk.conversations });
    const ch: RealtimeChannel = sb
      .channel(`conversations:${uid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "conversation" }, invalidate)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation" }, invalidate)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "conversation_member" }, invalidate)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_member" }, invalidate);
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [enabled, qc, uid]);
}

/* Live notifications for the signed-in user. RLS already limits the stream to
 * rows where recipient = me, so any INSERT refreshes the bell badge + list. The
 * key mirrors useNotifications() in hooks/queries.ts. */
export function useRealtimeNotifications(): void {
  const qc = useQueryClient();
  const uid = React.useId();

  React.useEffect(() => {
    const sb = getSupabaseBrowser();
    const ch: RealtimeChannel = sb
      .channel(`notifications:${uid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notification" }, () => {
        qc.invalidateQueries({ queryKey: ["notifications"] });
      });
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [qc, uid]);
}

/* Live hand-offs for the signed-in user. RLS already limits the stream to hand-offs
 * the caller can see, so any change to a handoff row (created/resolved) or to its
 * messages (a new note) invalidates the hand-offs query tree. The ["handoffs"] prefix
 * catches useHandoffs()'s ["handoffs","all"] key. Unique channel per hook instance. */
export function useRealtimeHandoffs(): void {
  const qc = useQueryClient();
  const uid = React.useId();

  React.useEffect(() => {
    const sb = getSupabaseBrowser();
    const invalidate = () => qc.invalidateQueries({ queryKey: ["handoffs"] });
    const ch: RealtimeChannel = sb
      .channel(`handoffs:${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "handoff" }, invalidate)
      .on("postgres_changes", { event: "*", schema: "public", table: "handoff_message" }, invalidate);
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [qc, uid]);
}

/* Live redirect requests (member → boss pre-approval). RLS scopes the stream to the
 * requester + the requesting department's bosses, so any change refreshes the review
 * queue + the requester's status. Unique channel per hook instance. */
export function useRealtimeHandoffRequests(): void {
  const qc = useQueryClient();
  const uid = React.useId();

  React.useEffect(() => {
    const sb = getSupabaseBrowser();
    const ch: RealtimeChannel = sb
      .channel(`handoff_requests:${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "handoff_request" }, () => {
        qc.invalidateQueries({ queryKey: qk.handoffRequests });
      });
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [qc, uid]);
}

/* Live one-meeting view. Any INSERT/UPDATE to the meeting row itself (status, notes,
 * lobby flag) or to its participant rows (join, admit, leave, decline) refreshes the
 * meeting query so the room + lobby stay current. RLS scopes the stream to meetings
 * the caller can access. Unique channel per hook instance; no-op when id is null. */
export function useRealtimeMeeting(meetingId: string | null): void {
  const qc = useQueryClient();
  const uid = React.useId();

  React.useEffect(() => {
    if (!meetingId) return;
    const sb = getSupabaseBrowser();
    const invalidate = () => {
      qc.invalidateQueries({ queryKey: qk.meeting(meetingId) });
      qc.invalidateQueries({ queryKey: qk.meetings });
    };
    const ch: RealtimeChannel = sb
      .channel(`meeting:${meetingId}:${uid}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meeting", filter: `id=eq.${meetingId}` },
        invalidate,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meeting_participant", filter: `meeting_id=eq.${meetingId}` },
        invalidate,
      );
    ch.subscribe((status) => setRealtimeStatus(status));

    return () => {
      sb.removeChannel(ch);
    };
  }, [meetingId, qc, uid]);
}

export type Typer = { id: string; name: string };

/* Ephemeral typing indicators over Realtime BROADCAST — no DB table. Each open
 * conversation gets its own 'typing:<id>' channel. notifyTyping broadcasts the
 * current user (throttled to ~once / 2s); listeners surface other typers and
 * auto-expire each after ~4s of silence. Self is excluded. No-op when null. */
const NOTIFY_THROTTLE_MS = 2_000;
const TYPER_TTL_MS = 4_000;

export function useTypingPresence(conversationId: string | null): {
  typers: Typer[];
  notifyTyping: () => void;
} {
  const { data: me } = useMe();
  const myId = me?.profile?.id ?? null;
  const myName = me?.profile?.full_name || me?.profile?.email?.split("@")[0] || "Someone";

  const [typers, setTypers] = React.useState<Typer[]>([]);
  const channelRef = React.useRef<RealtimeChannel | null>(null);
  const lastSentRef = React.useRef(0);
  // Per-typer expiry timers, so a fresh signal resets that person's countdown.
  const timersRef = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Keep these out of the effect deps so the channel doesn't churn on identity changes.
  const myIdRef = React.useRef(myId);
  myIdRef.current = myId;
  const myNameRef = React.useRef(myName);
  myNameRef.current = myName;

  React.useEffect(() => {
    if (!conversationId) {
      channelRef.current = null;
      return;
    }
    const sb = getSupabaseBrowser();
    const timers = timersRef.current;

    const expire = (id: string) => {
      const t = timers.get(id);
      if (t) clearTimeout(t);
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          setTypers((prev) => prev.filter((p) => p.id !== id));
        }, TYPER_TTL_MS),
      );
    };

    const ch: RealtimeChannel = sb
      .channel(`typing:${conversationId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, (msg) => {
        const payload = msg.payload as { profileId?: string; name?: string };
        const id = payload?.profileId;
        if (!id || id === myIdRef.current) return;
        const name = payload.name ?? "Someone";
        setTypers((prev) => (prev.some((p) => p.id === id) ? prev : [...prev, { id, name }]));
        expire(id);
      });
    ch.subscribe((status) => setRealtimeStatus(status));
    channelRef.current = ch;

    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      setTypers([]);
      channelRef.current = null;
      sb.removeChannel(ch);
    };
  }, [conversationId]);

  const notifyTyping = React.useCallback(() => {
    const ch = channelRef.current;
    const id = myIdRef.current;
    if (!ch || !id) return;
    const now = Date.now();
    if (now - lastSentRef.current < NOTIFY_THROTTLE_MS) return;
    lastSentRef.current = now;
    ch.send({ type: "broadcast", event: "typing", payload: { profileId: id, name: myNameRef.current } });
  }, []);

  return { typers, notifyTyping };
}
