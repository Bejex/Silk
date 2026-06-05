"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { initials } from "@/lib/format";
import { useProfiles, useMe, useDepartments } from "@/hooks/queries";
import { useStartOrCreateDm } from "@/hooks/mutations";

/* The .scr-newpop people-picker (ported from Orbit Messages.html). A search field
 * filters the org roster; picking one person opens a DM, two or more starts a group
 * (selected people show as removable chips with an optional group-name field). The
 * Start button calls useStartOrCreateDm() and navigates to /messages/[newId]. */
export function NewMessagePopover({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: profiles } = useProfiles();
  const { data: departments } = useDepartments();
  const startDm = useStartOrCreateDm();

  const [filter, setFilter] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [groupName, setGroupName] = React.useState("");

  // Reset the picker each time it (re)opens.
  React.useEffect(() => {
    if (open) {
      setFilter("");
      setSelected([]);
      setGroupName("");
    }
  }, [open]);

  // profile id -> its department (for the dept chip on each result row)
  const deptByProfile = React.useMemo(() => {
    const m = new Map<string, { name: string; color: string }>();
    for (const d of departments ?? []) {
      for (const mem of d.members) if (mem.profile_id) m.set(mem.profile_id, { name: d.name, color: d.color });
    }
    return m;
  }, [departments]);

  const myId = me?.profile?.id ?? null;
  const people = (profiles ?? []).filter((p) => p.id !== myId);
  const q = filter.trim().toLowerCase();
  const visible = q
    ? people.filter((p) => `${p.full_name ?? ""} ${p.email}`.toLowerCase().includes(q))
    : people;

  const selectedProfiles = selected
    .map((id) => people.find((p) => p.id === id))
    .filter(Boolean) as NonNullable<typeof profiles>;

  function toggle(id: string) {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  const isGroup = selected.length >= 2;
  const hint =
    selected.length === 0
      ? "Select someone to begin."
      : isGroup
        ? `Group of ${selected.length} people`
        : "1 person · direct message";

  async function start() {
    if (selected.length === 0 || startDm.isPending) return;
    const id = await startDm.mutateAsync({
      profileIds: selected,
      title: isGroup ? groupName.trim() || undefined : undefined,
    });
    onClose();
    router.push(`/messages/${id}`);
  }

  if (!open) return null;

  return (
    <div className="scr-newpop" role="dialog" aria-label="New message">
      <div className="scr-np-head">
        <div className="t">New message</div>
        <div className="s">Pick one person for a direct message, or more to start a group.</div>
      </div>

      <div className="scr-np-pick">
        <label className="scr-filter">
          <Icon name="search" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search people"
            aria-label="Search people"
            autoFocus
          />
        </label>

        {selectedProfiles.length > 0 && (
          <div className="scr-chips show">
            {selectedProfiles.map((p) => (
              <span className="scr-chip" key={p.id}>
                {p.full_name || p.email.split("@")[0]}
                <span className="x" onClick={() => toggle(p.id)} aria-label="Remove">
                  <Icon name="x" />
                </span>
              </span>
            ))}
          </div>
        )}

        {isGroup && (
          <div className="scr-gname show">
            <input
              className="input"
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name (optional)"
              aria-label="Group name"
            />
          </div>
        )}
      </div>

      <div className="scr-np-list">
        {visible.map((p) => {
          const dept = deptByProfile.get(p.id) ?? null;
          const sel = selected.includes(p.id);
          return (
            <div className={`scr-pick${sel ? " sel" : ""}`} key={p.id} onClick={() => toggle(p.id)}>
              <span className="avatar sm" style={{ background: p.avatar_color }}>
                {initials(p.full_name, p.email)}
              </span>
              <span className="who">
                <span className="n">{p.full_name || p.email.split("@")[0]}</span>
              </span>
              {dept && (
                <span className="dept">
                  <span className="sw" style={{ background: dept.color }} />
                  {dept.name}
                </span>
              )}
              <span className="pk-check">
                <Icon name="check" />
              </span>
            </div>
          );
        })}
        {visible.length === 0 && <div className="scr-np-empty show">No people match that search.</div>}
      </div>

      <div className="scr-np-foot">
        <div className="hint">{hint}</div>
        <button className="btn btn-primary" onClick={start} disabled={selected.length === 0 || startDm.isPending}>
          <Icon name="arrow-right" />
          {startDm.isPending ? "Starting…" : "Start"}
        </button>
      </div>
    </div>
  );
}
