"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { useSendMessage, useMarkConversationRead } from "@/hooks/mutations";
import { MentionText } from "./MentionText";
import type { ProfileLite } from "./types";

type MentionTarget = { id: string; name: string; sub: string; color: string };

// The message being replied to: its id (sent as reply_to_id), the resolved author
// name, and the raw body (rendered as a quoted snippet via MentionText).
type ReplyTarget = { id: string; author: string; body: string };

// The .scr-composer: a textarea with @-mention autocomplete, a (no-op for now)
// paperclip, and a Send button enabled only with content. Enter sends, Shift+Enter
// inserts a newline. Picking a mention inserts the @[[uuid]] token but the textarea
// displays '@Name' (the display text); on send the display tokens are mapped back to
// @[[uuid]] storage tokens. Marks the conversation read on mount + when messages change.
export function Composer({
  conversationId,
  members,
  placeholder,
  messageCount,
  onTyping,
  replyTo,
  onClearReply,
  profilesById,
}: {
  conversationId: string;
  members: MentionTarget[];
  placeholder: string;
  messageCount: number;
  onTyping?: () => void;
  replyTo?: ReplyTarget | null;
  onClearReply?: () => void;
  profilesById?: Map<string, ProfileLite>;
}) {
  const [text, setText] = React.useState("");
  const [focus, setFocus] = React.useState(false);
  const [mentionQuery, setMentionQuery] = React.useState<string | null>(null);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const taRef = React.useRef<HTMLTextAreaElement | null>(null);
  const send = useSendMessage();
  const markRead = useMarkConversationRead();

  // Picked mentions as positional ranges into the current text, so we can convert
  // the displayed '@Name' back to its '@[[uuid]]' storage token without relying on
  // order-dependent substring matching (which breaks for prefix names like Ann/Anna).
  // `display` is the exact '@Name' text inserted; if an edit makes the text at the
  // tracked range no longer equal `display`, the mention drifted and is dropped.
  const mentions = React.useRef<Array<{ start: number; display: string; id: string }>>([]);

  React.useEffect(() => {
    markRead.mutate({ conversationId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, messageCount]);

  // Focus the textarea when a reply target is set so the user can type immediately.
  React.useEffect(() => {
    if (replyTo) taRef.current?.focus();
  }, [replyTo?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const matches = React.useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members
      .filter((m) => m.name.toLowerCase().includes(q) || m.sub.toLowerCase().includes(q))
      .slice(0, 6);
  }, [mentionQuery, members]);

  function syncMentionState(value: string, caret: number) {
    const upto = value.slice(0, caret);
    const at = upto.lastIndexOf("@");
    if (at === -1) {
      setMentionQuery(null);
      return;
    }
    const between = upto.slice(at + 1);
    // Only an active mention if there's no whitespace since the '@'.
    if (/\s/.test(between)) {
      setMentionQuery(null);
      return;
    }
    setMentionQuery(between);
    setActiveIdx(0);
  }

  // Reconcile tracked mention ranges against an edit: shift the offsets of ranges
  // after the edit point so positions stay accurate, drop any range the edit cut
  // into (mention drift → it becomes plain text), then verify the '@Name' text still
  // survives verbatim at the (possibly shifted) range.
  function reconcileMentions(prev: string, next: string) {
    const delta = next.length - prev.length;
    // Find the first index where prev and next diverge — the edit's left boundary.
    let editAt = 0;
    while (editAt < prev.length && editAt < next.length && prev[editAt] === next[editAt]) editAt++;
    mentions.current = mentions.current
      .map((mn) => {
        const end = mn.start + mn.display.length;
        if (end <= editAt) return mn; // entirely before the edit — unchanged
        if (mn.start >= editAt) return { ...mn, start: mn.start + delta }; // after — shift
        return null; // edit lands inside the mention — it drifted, drop it
      })
      .filter(
        (mn): mn is { start: number; display: string; id: string } =>
          mn !== null &&
          mn.start >= 0 &&
          next.slice(mn.start, mn.start + mn.display.length) === mn.display,
      );
  }

  function onChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const next = e.target.value;
    reconcileMentions(text, next);
    setText(next);
    syncMentionState(next, e.target.selectionStart ?? next.length);
    onTyping?.(); // throttled inside the hook — broadcasts the typing presence
  }

  function pickMention(t: MentionTarget) {
    const ta = taRef.current;
    const caret = ta?.selectionStart ?? text.length;
    const upto = text.slice(0, caret);
    const at = upto.lastIndexOf("@");
    if (at === -1) return;
    // The displayed token is '@Name'; the trailing space is not part of the mention.
    const token = `@${t.name}`;
    const display = `${token} `;
    const next = text.slice(0, at) + display + text.slice(caret);
    // The replaced span (the in-progress '@query') had length caret - at; everything
    // tracked after it shifts by the difference between the inserted display and that.
    const shift = display.length - (caret - at);
    mentions.current = mentions.current
      .filter((mn) => mn.start + mn.display.length <= at) // keep those fully before
      .concat(mentions.current.filter((mn) => mn.start >= caret).map((mn) => ({ ...mn, start: mn.start + shift })));
    mentions.current.push({ start: at, display: token, id: t.id });
    setText(next);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      ta?.focus();
      const pos = at + display.length;
      ta?.setSelectionRange(pos, pos);
    });
  }

  // Convert displayed '@Name' tokens back to @[[uuid]] storage tokens before sending,
  // using the tracked positional ranges (right-to-left so earlier offsets stay valid).
  // Only ranges whose '@Name' text still survives verbatim are replaced.
  function toStorage(value: string): string {
    const valid = mentions.current
      .filter((mn) => value.slice(mn.start, mn.start + mn.display.length) === mn.display)
      .sort((a, b) => b.start - a.start);
    let out = value;
    for (const mn of valid) {
      out = out.slice(0, mn.start) + `@[[${mn.id}]]` + out.slice(mn.start + mn.display.length);
    }
    return out;
  }

  function submit() {
    const body = text.trim();
    if (!body) return;
    send.mutate({ conversationId, body: toStorage(text).trim(), replyToId: replyTo?.id ?? null });
    setText("");
    setMentionQuery(null);
    mentions.current = [];
    onClearReply?.();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionQuery !== null && matches.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % matches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + matches.length) % matches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pickMention(matches[activeIdx]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  const canSend = text.trim().length > 0;

  return (
    <div className="scr-composer">
      {mentionQuery !== null && matches.length ? (
        <div className="scr-mpop open" data-mpop>
          <div className="mphead">People</div>
          {matches.map((t, i) => (
            <div
              key={t.id}
              className={`scr-mopt${i === activeIdx ? " active" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pickMention(t);
              }}
            >
              <span className="avatar xs" style={{ background: t.color }}>
                {t.name
                  .split(/\s+/)
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="who">
                <span className="n">{t.name}</span>
                <span className="r">{t.sub}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {replyTo ? (
        <div className="scr-replybar" data-replybar>
          <span className="rico">
            <Icon name="corner-up-left" />
          </span>
          <span className="rinfo">
            <span className="rlabel">
              Replying to <span className="ra">{replyTo.author}</span>
            </span>
            <span className="rtext">
              {profilesById ? <MentionText body={replyTo.body} profilesById={profilesById} /> : replyTo.body}
            </span>
          </span>
          <button className="rx" type="button" aria-label="Clear reply" onClick={() => onClearReply?.()}>
            <Icon name="x" />
          </button>
        </div>
      ) : null}
      <div className={`scr-composer-box${focus ? " focus" : ""}`}>
        <button className="btn icon btn-ghost" aria-label="Attach file" type="button">
          <Icon name="paperclip" />
        </button>
        <textarea
          ref={taRef}
          className="ta"
          rows={1}
          data-composer
          placeholder={placeholder}
          value={text}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
        />
        <button
          className="btn icon btn-primary send"
          data-send
          aria-label="Send"
          type="button"
          disabled={!canSend}
          onClick={submit}
        >
          <Icon name="send" />
        </button>
      </div>
      <div className="scr-hint">
        <span className="kbd">Enter</span>to send
        <span style={{ color: "var(--fg-soft)" }}>·</span>
        <span className="kbd">Shift + Enter</span>for newline
      </div>
    </div>
  );
}

// Build the mention-target list from member/roster profiles.
export function toMentionTargets(profiles: ProfileLite[]): MentionTarget[] {
  return profiles.map((p) => ({
    id: p.id,
    name: p.full_name || p.email.split("@")[0],
    sub: p.email,
    color: p.avatar_color,
  }));
}
