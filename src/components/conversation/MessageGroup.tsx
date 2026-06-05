"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useEditMessage, useDeleteMessage } from "@/hooks/mutations";
import { MentionText } from "./MentionText";
import type { MessageVM, ProfileLite } from "./types";

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

// Per-message hover/focus action toolbar pinned top-right of the row, plus an inline
// edit-in-place textarea and an inline delete confirm. Reply/Copy show for everyone;
// Edit/Delete only for the author (myId). The overflow .scr-dd repeats the same actions
// with Delete in a danger row, and is keyboard-navigable. The deleted tombstone gets no
// toolbar.
function MessageRow({
  message,
  isMine,
  conversationId,
  profilesById,
  onReply,
}: {
  message: MessageVM;
  isMine: boolean;
  conversationId: string;
  profilesById: Map<string, ProfileLite>;
  onReply: (m: MessageVM) => void;
}) {
  const [ddOpen, setDdOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [draft, setDraft] = React.useState(message.body);
  const ddRef = React.useRef<HTMLDivElement | null>(null);
  const editRef = React.useRef<HTMLTextAreaElement | null>(null);
  const editMsg = useEditMessage();
  const deleteMsg = useDeleteMessage();

  // Close the overflow menu on outside mousedown / Escape (the good NotificationsBell pattern).
  React.useEffect(() => {
    if (!ddOpen) return;
    const onDown = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDdOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ddOpen]);

  // When entering edit, prefill with the stored body and focus the caret at the end.
  function startEdit() {
    setDdOpen(false);
    setConfirming(false);
    setDraft(message.body);
    setEditing(true);
  }

  React.useEffect(() => {
    if (!editing) return;
    const ta = editRef.current;
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 220)}px`;
    }
  }, [editing]);

  function saveEdit() {
    const body = draft.trim();
    if (!body) {
      setEditing(false);
      return;
    }
    if (body !== message.body) {
      editMsg.mutate({ id: message.id, conversationId, body });
    }
    setEditing(false);
  }

  function copyText() {
    setDdOpen(false);
    try {
      navigator.clipboard?.writeText(message.body);
    } catch {
      /* clipboard unavailable — no-op */
    }
  }

  function confirmDelete() {
    deleteMsg.mutate({ id: message.id, conversationId });
    setConfirming(false);
  }

  // Keyboard nav inside the open overflow menu (ArrowUp/Down between options, Esc closes).
  function onMenuKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const menu = e.currentTarget;
    const opts = Array.from(menu.querySelectorAll<HTMLElement>(".scr-dd-opt"));
    const i = opts.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      (opts[i + 1] || opts[0])?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      (opts[i - 1] || opts[opts.length - 1])?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDdOpen(false);
    }
  }

  return (
    <div className="scr-row">
      {message.replyTo ? (
        <div className="scr-reply">
          <Icon name="corner-up-left" />
          <span className="ra">
            {message.replyTo.author?.full_name || message.replyTo.author?.email?.split("@")[0] || "Unknown"}
          </span>
          <span className="rt">
            <MentionText body={message.replyTo.body} profilesById={profilesById} />
          </span>
        </div>
      ) : null}

      {editing ? (
        <div className="scr-edit">
          <textarea
            ref={editRef}
            className="textarea"
            rows={2}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              const ta = e.currentTarget;
              ta.style.height = "auto";
              ta.style.height = `${Math.min(ta.scrollHeight, 220)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                saveEdit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setEditing(false);
              }
            }}
          />
          <div className="scr-edit-foot">
            <button className="btn sm btn-primary" type="button" onClick={saveEdit}>
              Save
            </button>
            <button className="btn sm btn-ghost" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <span className="scr-edit-hint">
              <span className="kbd">Enter</span>to save
              <span style={{ color: "var(--fg-soft)" }}>·</span>
              <span className="kbd">Esc</span>to cancel
            </span>
          </div>
        </div>
      ) : (
        <div className="scr-msg" style={confirming ? { opacity: 0.5 } : undefined}>
          <MentionText body={message.body} profilesById={profilesById} />
          {message.edited_at ? <span className="edited">(edited)</span> : null}
        </div>
      )}

      {confirming ? (
        <div className="scr-confirm">
          <span className="ic">
            <Icon name="trash-2" />
          </span>
          <span className="ct">
            Delete this message?<span className="sub">This can&rsquo;t be undone.</span>
          </span>
          <span className="ca">
            <button className="btn sm btn-danger" type="button" onClick={confirmDelete}>
              Delete
            </button>
            <button className="btn sm btn-ghost" type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </span>
        </div>
      ) : null}

      {/* per-message toolbar — pinned top-right, revealed on row hover/focus or open menu */}
      {!editing ? (
        <div className="scr-act" role="toolbar" aria-label="Message actions">
          <button
            className="btn icon sm btn-ghost"
            type="button"
            data-act="reply"
            title="Reply"
            aria-label="Reply"
            onClick={() => onReply(message)}
          >
            <Icon name="corner-up-left" />
          </button>
          <button
            className="btn icon sm btn-ghost"
            type="button"
            data-act="copy"
            title="Copy text"
            aria-label="Copy text"
            onClick={copyText}
          >
            <Icon name="copy" />
          </button>
          {isMine ? (
            <>
              <button
                className="btn icon sm btn-ghost"
                type="button"
                data-act="edit"
                title="Edit"
                aria-label="Edit"
                onClick={startEdit}
              >
                <Icon name="pencil" />
              </button>
              <button
                className="btn icon sm btn-ghost"
                type="button"
                data-act="delete"
                title="Delete"
                aria-label="Delete"
                onClick={() => {
                  setDdOpen(false);
                  setConfirming(true);
                }}
              >
                <Icon name="trash-2" />
              </button>
            </>
          ) : null}
          <div className={`scr-dd${ddOpen ? " open" : ""}`} ref={ddRef} data-dd>
            <button
              className="btn icon sm btn-ghost"
              type="button"
              data-dd-trigger
              title="More actions"
              aria-haspopup="menu"
              aria-expanded={ddOpen}
              aria-label="More actions"
              onClick={(e) => {
                e.stopPropagation();
                setDdOpen((o) => !o);
              }}
            >
              <Icon name="more-horizontal" />
            </button>
            <div className="scr-dd-menu" role="menu" onKeyDown={onMenuKeyDown}>
              <div
                className="scr-dd-opt"
                role="menuitem"
                tabIndex={0}
                onClick={() => {
                  setDdOpen(false);
                  onReply(message);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setDdOpen(false);
                    onReply(message);
                  }
                }}
              >
                <Icon name="corner-up-left" />
                Reply
              </div>
              {isMine ? (
                <div
                  className="scr-dd-opt"
                  role="menuitem"
                  tabIndex={0}
                  onClick={startEdit}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      startEdit();
                    }
                  }}
                >
                  <Icon name="pencil" />
                  Edit
                </div>
              ) : null}
              <div
                className="scr-dd-opt"
                role="menuitem"
                tabIndex={0}
                onClick={copyText}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    copyText();
                  }
                }}
              >
                <Icon name="copy" />
                Copy text
              </div>
              {isMine ? (
                <>
                  <div className="scr-dd-sep" />
                  <div
                    className="scr-dd-opt danger"
                    role="menuitem"
                    tabIndex={0}
                    onClick={() => {
                      setDdOpen(false);
                      setConfirming(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDdOpen(false);
                        setConfirming(true);
                      }
                    }}
                  >
                    <Icon name="trash-2" />
                    Delete
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// A single author group: avatar + name/time header + the consecutive message lines.
// Deleted messages render the muted 'Message deleted' tombstone (no toolbar); other
// messages get the hover action toolbar via MessageRow. The group is flagged .is-tomb
// when its single line is a tombstone so the toolbar stays hidden.
export function MessageGroup({
  messages,
  profilesById,
  myId,
  conversationId,
  onReply,
}: {
  messages: MessageVM[];
  profilesById: Map<string, ProfileLite>;
  myId: string | null;
  conversationId: string;
  onReply: (m: MessageVM) => void;
}) {
  const head = messages[0];
  const author = head.author;
  const name = author?.full_name || author?.email?.split("@")[0] || "Unknown";

  return (
    <div className="scr-grp">
      <span className="av">
        <span className="avatar" style={{ background: author?.avatar_color ?? "var(--slate-500)" }}>
          {initials(author?.full_name, author?.email)}
        </span>
      </span>
      <div className="scr-grp-body">
        <div className="scr-grp-head">
          <span className="who">{name}</span>
          <span className="when">{timeLabel(head.created_at)}</span>
        </div>
        {messages.map((m) =>
          m.deleted_at ? (
            <div className="scr-msg deleted" key={m.id}>
              <Icon name="ban" />
              Message deleted
            </div>
          ) : (
            <MessageRow
              key={m.id}
              message={m}
              isMine={myId != null && m.author_id === myId}
              conversationId={conversationId}
              profilesById={profilesById}
              onReply={onReply}
            />
          ),
        )}
      </div>
    </div>
  );
}
