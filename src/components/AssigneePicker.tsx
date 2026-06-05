"use client";

/**
 * AssigneePicker — a reusable people-picker popover (Orbit design).
 *
 * Fixes E2E BUG-1 (popover clipped off-screen — now max-height + internal
 * scroll, and flips up/left so it never clips) and BUG-4 (listed every org
 * profile — now scopes to the workstream department's members, with the rest
 * of the org tucked under a collapsed "Everyone else" disclosure).
 *
 * ── API ──────────────────────────────────────────────────────────────────
 * There are two ways to use this:
 *
 * 1) <AssigneeTrigger> — the simple drop-in. Renders the avatar button itself,
 *    owns `open` state, and handles outside-click. Use this on the board card,
 *    dept tasks, My Work, etc.
 *
 *      <AssigneeTrigger
 *        currentAssigneeId={task.assignee_id}
 *        departmentId={node.department_id}   // the workstream dept; null = all
 *        onPick={(id) => reassign.mutate({ taskId, assigneeId: id })}
 *        labelled                            // optional: name + chevron (slide-over)
 *      />
 *
 * 2) <AssigneePicker> — the popover surface only (no trigger). The caller
 *    renders its OWN `.asn` positioned container + avatar button and owns the
 *    `open` flag. The picker mounts inside that container and positions /
 *    flips relative to it. Use when you already have a styled trigger.
 *
 *      <div className="asn">
 *        <button className="asn-trigger" onClick={() => setOpen(o => !o)}>…</button>
 *        <AssigneePicker
 *          open={open}
 *          currentAssigneeId={task.assignee_id}
 *          departmentId={deptId}
 *          onPick={(id) => { reassign(id); setOpen(false); }}
 *          onClose={() => setOpen(false)}
 *        />
 *      </div>
 *
 * Both require src/styles/screens/assignee.css to be imported by the screen.
 * The popover's class contract (for screen agents) is:
 *   container: .asn (+ .open / .flip-up / .flip-left)
 *   surface:   .dd-menu  →  .dd-search, .dd-unassign, .dd-rule, .dd-scroll,
 *              .dd-sec, .dd-opt (.sel), .dd-more (.open), .dd-else, .dd-empty
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useDepartments, useProfiles } from "@/hooks/queries";
import { initials } from "@/lib/format";
import "@/styles/screens/assignee.css";

type Person = {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_color: string;
  /** Role line shown under the name (dept role for dept members, org role otherwise). */
  role: string;
  /** Department chip, when the person belongs to a department. */
  dept: { name: string; color: string } | null;
};

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  pm: "PM",
  member: "Member",
  shareholder: "Shareholder",
  admin: "Admin",
};

/** Local-part of the email handle (before @) used for search. */
function handle(email: string | null): string {
  return (email ?? "").split("@")[0] ?? "";
}

function searchBlob(p: Person): string {
  return [p.full_name ?? "", handle(p.email), p.role, p.dept?.name ?? ""].join(" ").toLowerCase();
}

/* ---------------- the popover surface ---------------- */

export function AssigneePicker({
  currentAssigneeId,
  departmentId,
  onPick,
  onClose,
  open,
}: {
  currentAssigneeId: string | null;
  departmentId: string | null;
  onPick: (profileId: string | null) => void;
  onClose: () => void;
  open: boolean;
}) {
  const { data: departments } = useDepartments();
  const { data: profiles } = useProfiles();

  const [q, setQ] = useState("");
  const [elseOpen, setElseOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Department members (Owner / PM / Member of the workstream's dept), and the
  // org-wide fallback (everyone else).
  const { deptPeople, elsePeople } = useMemo(() => {
    const allProfiles = profiles ?? [];
    const dept = departmentId ? (departments ?? []).find((d) => d.id === departmentId) ?? null : null;

    if (!dept) {
      // No department context → show all org profiles under "Department".
      const everyone: Person[] = allProfiles.map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        avatar_color: p.avatar_color,
        role: ROLE_LABEL[p.org_role] ?? p.org_role,
        dept: null,
      }));
      return { deptPeople: everyone, elsePeople: [] as Person[] };
    }

    const deptChip = { name: dept.name, color: dept.color };
    const memberIds = new Set<string>();
    const deptPeople: Person[] = [];
    for (const m of dept.members) {
      if (!m.profile) continue;
      memberIds.add(m.profile.id);
      deptPeople.push({
        id: m.profile.id,
        full_name: m.profile.full_name,
        email: m.profile.email,
        avatar_color: m.profile.avatar_color,
        role: ROLE_LABEL[m.dept_role] ?? m.dept_role,
        dept: deptChip,
      });
    }

    const elsePeople: Person[] = allProfiles
      .filter((p) => !memberIds.has(p.id))
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        avatar_color: p.avatar_color,
        role: ROLE_LABEL[p.org_role] ?? p.org_role,
        dept: null,
      }));

    return { deptPeople, elsePeople };
  }, [departments, profiles, departmentId]);

  // Reset transient UI each time the popover opens; focus the search input.
  useEffect(() => {
    if (!open) return;
    setQ("");
    setElseOpen(false);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  // Smart placement: open downward by default, flip up when there's no room
  // below, flip left when the menu would run off the right edge. Classes are
  // applied to the parent `.asn` container (our offsetParent).
  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const asn = menu?.parentElement as HTMLElement | null;
    if (!menu || !asn) return;

    const reflow = () => {
      asn.classList.remove("flip-up", "flip-left");
      const r = asn.getBoundingClientRect();
      const mh = menu.offsetHeight;
      const mw = menu.offsetWidth;
      const below = window.innerHeight - r.bottom;
      const above = r.top;
      if (below < mh + 16 && above > below) asn.classList.add("flip-up");
      if (r.left + mw > window.innerWidth - 12) asn.classList.add("flip-left");
    };

    reflow();
    window.addEventListener("resize", reflow);
    window.addEventListener("scroll", reflow, true);
    return () => {
      window.removeEventListener("resize", reflow);
      window.removeEventListener("scroll", reflow, true);
      asn.classList.remove("flip-up", "flip-left");
    };
    // Re-measure when the menu height can change (filter / disclosure).
  }, [open, q, elseOpen, deptPeople.length, elsePeople.length]);

  // Close on outside mousedown (containerRef.contains check) and Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const asn = menuRef.current?.parentElement;
      if (asn && !asn.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const query = q.trim().toLowerCase();
  const searching = query.length > 0;
  const filter = (people: Person[]) =>
    searching ? people.filter((p) => searchBlob(p).includes(query)) : people;

  const deptVisible = filter(deptPeople);
  const elseVisible = filter(elsePeople);
  const total = deptVisible.length + elseVisible.length;
  // While searching, always reveal matching "everyone else" rows.
  const showElseRows = searching ? elseVisible.length > 0 : elseOpen;

  const pick = (id: string | null) => {
    onPick(id);
    onClose();
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
    if (e.key === "Enter") {
      const first = deptVisible[0] ?? elseVisible[0];
      if (first) pick(first.id);
    }
  };

  const Row = ({ p }: { p: Person }) => (
    <div
      className={`dd-opt${currentAssigneeId === p.id ? " sel" : ""}`}
      role="option"
      aria-selected={currentAssigneeId === p.id}
      onClick={() => pick(p.id)}
    >
      <span className="avatar sm" style={{ background: p.avatar_color }}>
        {initials(p.full_name, p.email)}
      </span>
      <span className="who">
        <span className="nm">{p.full_name || p.email}</span>
        <span className="sub">
          {p.dept ? (
            <span className="dept">
              <span className="sw" style={{ background: p.dept.color }} />
              {p.dept.name}
            </span>
          ) : null}
          <span className="rl">{p.role}</span>
        </span>
      </span>
      <Icon name="check" size={15} className="check" />
    </div>
  );

  return (
    <div className="dd-menu" role="listbox" ref={menuRef}>
      <div className="dd-search">
        <Icon name="search" size={14} />
        <input
          ref={inputRef}
          type="text"
          placeholder="Assign to…"
          aria-label="Assign to"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onSearchKeyDown}
        />
      </div>

      <div
        className={`dd-unassign${currentAssigneeId === null ? " sel" : ""}`}
        role="option"
        aria-selected={currentAssigneeId === null}
        onClick={() => pick(null)}
      >
        <span className="ux">
          <Icon name="user-x" />
        </span>
        Unassign
        <Icon name="check" size={15} className="check" />
      </div>

      <div className="dd-rule" />

      <div className="dd-scroll">
        {total === 0 ? (
          <div className="dd-empty">
            <span className="art">
              <Icon name="search-x" size={19} />
            </span>
            <span className="et">No people match</span>
            <span className="es">Try a different name or @handle</span>
          </div>
        ) : (
          <div className="dd-list">
            {deptVisible.length > 0 && <div className="dd-sec">Department</div>}
            {deptVisible.map((p) => (
              <Row key={p.id} p={p} />
            ))}

            {elsePeople.length > 0 && !searching && (
              <div
                className={`dd-more${elseOpen ? " open" : ""}`}
                onClick={() => setElseOpen((o) => !o)}
              >
                <span className="ch">
                  <Icon name="chevron-right" size={14} />
                </span>
                Everyone else
                <span className="n">{elsePeople.length}</span>
              </div>
            )}

            {showElseRows && elseVisible.length > 0 && (
              <>
                {searching && <div className="dd-sec">Everyone else</div>}
                <div className="dd-else open">
                  {elseVisible.map((p) => (
                    <Row key={p.id} p={p} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- convenience trigger + popover ---------------- */

export function AssigneeTrigger({
  currentAssigneeId,
  departmentId,
  onPick,
  labelled = false,
  disabled = false,
  title = "Assign / reassign",
}: {
  currentAssigneeId: string | null;
  departmentId: string | null;
  onPick: (profileId: string | null) => void;
  /** Slide-over style: avatar + name + chevron, full width. */
  labelled?: boolean;
  /** Render the avatar only, no menu (e.g. locked tasks). */
  disabled?: boolean;
  title?: string;
}) {
  const { data: profiles } = useProfiles();
  const [open, setOpen] = useState(false);

  const me = (profiles ?? []).find((p) => p.id === currentAssigneeId) ?? null;

  const avatar = me ? (
    <span className="avatar sm" style={{ background: me.avatar_color }}>
      {initials(me.full_name, me.email)}
    </span>
  ) : (
    <span className="av-empty">
      <Icon name="user" />
    </span>
  );

  if (disabled) {
    return labelled ? (
      <button className="asn-trigger labelled" type="button" disabled>
        {avatar}
        <span className={`tn${me ? "" : " muted"}`}>{me ? me.full_name || me.email : "Unassigned"}</span>
      </button>
    ) : (
      avatar
    );
  }

  return (
    <div className={`asn${open ? " open" : ""}`} onPointerDown={(e) => e.stopPropagation()}>
      <button
        className={`asn-trigger${labelled ? " labelled" : ""}`}
        type="button"
        aria-haspopup="listbox"
        aria-label={title}
        title={title}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        {avatar}
        {labelled && (
          <>
            <span className={`tn${me ? "" : " muted"}`}>
              {me ? me.full_name || me.email : "Unassigned"}
            </span>
            <span className="tchev">
              <Icon name="chevron-down" size={15} />
            </span>
          </>
        )}
      </button>
      <AssigneePicker
        open={open}
        currentAssigneeId={currentAssigneeId}
        departmentId={departmentId}
        onPick={onPick}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

export default AssigneePicker;
