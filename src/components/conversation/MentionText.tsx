"use client";

import * as React from "react";

type ProfileLite = { id: string; full_name: string | null; email: string };

const MENTION_RE = /@\[\[([0-9a-f-]{36})\]\]/gi;

// Renders a message body, turning @[[<uuid>]] tokens into accent .scr-mention chips
// by resolving each uuid to '@Name' via the provided roster. Unknown ids fall back
// to '@unknown'. Plain text is rendered verbatim.
export function MentionText({
  body,
  profilesById,
}: {
  body: string;
  profilesById: Map<string, ProfileLite>;
}) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  MENTION_RE.lastIndex = 0;
  let key = 0;
  while ((m = MENTION_RE.exec(body)) !== null) {
    if (m.index > last) parts.push(body.slice(last, m.index));
    const p = profilesById.get(m[1]);
    const name = p?.full_name || p?.email?.split("@")[0] || "unknown";
    parts.push(
      <span className="scr-mention" key={`m${key++}`}>
        @{name}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < body.length) parts.push(body.slice(last));
  return <>{parts}</>;
}
