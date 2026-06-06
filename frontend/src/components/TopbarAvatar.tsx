"use client";

import { useMe } from "@/hooks/queries";
import { initials } from "@/lib/format";

export function TopbarAvatar() {
  const me = useMe().data?.profile ?? null;
  const label = me ? initials(me.full_name, me.email) : "?";
  const color = me?.avatar_color ?? "var(--indigo-500)";

  return (
    <span className="avatar sm" style={{ background: color }}>
      {label}
    </span>
  );
}
