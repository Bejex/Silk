"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useDepartments, useDeptTasks, useProfiles, useMe, useOrg } from "@/hooks/queries";
import {
  useAddDepartmentMember,
  useUpdateDepartmentMemberRole,
  useRemoveDepartmentMember,
} from "@/hooks/mutations";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import "@/styles/screens/team.css";

/* Orbit — Department Team Roster. Ported from the design bundle's "Orbit Team.html"
 * + orbit-team.js. A department Owner / PM (or an org Admin) manages the people on a
 * department: list / grid roster with per-member workload, a row more-menu (view
 * assigned tasks · change role · remove), and three modals (add member picker,
 * change role, remove confirm). Roster + workload come from real data
 * (useDepartments members + useDeptTasks workload); all writes go through the
 * RLS-gated department_member mutations. The prototype's preview state-switcher and
 * mock arrays are dropped — state is driven by the query. */

type DeptRole = "owner" | "pm" | "member";

const ROLES: Record<DeptRole, { nm: string; icon: string }> = {
  owner: { nm: "Owner", icon: "crown" },
  pm: { nm: "PM", icon: "clipboard-list" },
  member: { nm: "Member", icon: "user" },
};

const ROLE_OPTIONS: { role: DeptRole; icon: string; desc: string }[] = [
  { role: "owner", icon: "crown", desc: "Full control of the department — manage members, roles, tasks, and hand-off gates." },
  { role: "pm", icon: "clipboard-list", desc: "Assign and triage tasks, approve hand-offs into the department. Can't remove members." },
  { role: "member", icon: "user", desc: "Works assigned tasks and raises hand-off requests. No management permissions." },
];

// Active-task workload bucket (mirrors orbit-team.js: capacity 12, ok ≤4, busy ≤8, over >8).
const CAPACITY = 12;
function loadMeta(active: number): { pct: number; cls: "ok" | "busy" | "over" } {
  const pct = Math.max(7, Math.min(100, Math.round((active / CAPACITY) * 100)));
  const cls = active <= 4 ? "ok" : active <= 8 ? "busy" : "over";
  return { pct, cls };
}

// The prototype's @handle — derived from the email local-part (no handle column).
function handleOf(email: string): string {
  return (email.split("@")[0] || "").toLowerCase();
}

type ProfileLite = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
  org_role: string;
};

type Member = {
  id: string; // department_member id
  profile: ProfileLite;
  role: DeptRole;
};

export default function TeamPage({ params }: { params: { id: string } }) {
  const deptId = params.id;
  const router = useRouter();

  const { data: departments, isLoading: deptLoading } = useDepartments();
  const { data: deptTasks } = useDeptTasks(deptId);
  const { data: profiles } = useProfiles();
  const me = useMe().data;
  const orgId = useOrg().data?.id ?? null;

  const addMember = useAddDepartmentMember();
  const updateRole = useUpdateDepartmentMemberRole();
  const removeMember = useRemoveDepartmentMember();

  const [view, setView] = useState<"list" | "grid">("list");
  const [openMenu, setOpenMenu] = useState<string | null>(null); // department_member id
  const [menuUp, setMenuUp] = useState(false);

  // modals
  const [roleTarget, setRoleTarget] = useState<Member | null>(null);
  const [roleSelected, setRoleSelected] = useState<DeptRole>("member");
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [addSelected, setAddSelected] = useState<Record<string, true>>({});
  const [addRole, setAddRole] = useState<DeptRole>("member");
  const addSearchRef = useRef<HTMLInputElement | null>(null);

  const dept = useMemo(
    () => (departments ?? []).find((d) => d.id === deptId) ?? null,
    [departments, deptId],
  );

  const myProfileId = me?.profile.id ?? null;
  const isAdmin = me?.profile.org_role === "admin";
  const isShareholder = me?.profile.org_role === "shareholder";
  const isDeptBoss = (me?.memberships ?? []).some(
    (m) => m.department_id === deptId && (m.dept_role === "owner" || m.dept_role === "pm"),
  );
  const canManage = isAdmin || isShareholder || isDeptBoss;

  // Roster = department members with a resolved profile.
  const members: Member[] = useMemo(
    () =>
      (dept?.members ?? [])
        .filter((m) => m.profile)
        .map((m) => ({
          id: m.id,
          profile: m.profile as ProfileLite,
          role: m.dept_role as DeptRole,
        })),
    [dept],
  );

  const workload = deptTasks?.workload ?? {};

  // Org people not already on this department (for the add-member picker).
  const memberProfileIds = useMemo(
    () => new Set(members.map((m) => m.profile.id)),
    [members],
  );
  const available = useMemo(
    () => (profiles ?? []).filter((p) => !memberProfileIds.has(p.id)),
    [profiles, memberProfileIds],
  );
  const availableFiltered = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return available;
    return available.filter((p) => {
      const hay = `${p.full_name ?? ""} ${handleOf(p.email)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [available, addSearch]);

  // Close the row more-menu on outside click / Escape.
  useEffect(() => {
    if (!openMenu) return;
    function onDown(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".scr-team .t-more")) setOpenMenu(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", () => setOpenMenu(null));
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  // Esc closes any open modal.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setRoleTarget(null);
      setRemoveTarget(null);
      setAddOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Focus the picker search when the add modal opens.
  useEffect(() => {
    if (addOpen) setTimeout(() => addSearchRef.current?.focus(), 40);
  }, [addOpen]);

  function toggleMenu(memberId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (openMenu === memberId) {
      setOpenMenu(null);
      return;
    }
    const more = (e.currentTarget as HTMLElement).closest(".t-more");
    if (more) {
      const r = more.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      setMenuUp(below < 200 && r.top > below);
    }
    setOpenMenu(memberId);
  }

  function openRoleModal(m: Member) {
    setOpenMenu(null);
    setRoleTarget(m);
    setRoleSelected(m.role);
  }
  function openRemoveModal(m: Member) {
    setOpenMenu(null);
    setRemoveTarget(m);
  }
  function openAddModal() {
    setAddSelected({});
    setAddSearch("");
    setAddRole("member");
    setAddOpen(true);
  }
  function viewMemberTasks() {
    setOpenMenu(null);
    router.push(`/departments/${deptId}/tasks`);
  }

  function saveRole() {
    if (!roleTarget) return;
    updateRole.mutate({ id: roleTarget.id, role: roleSelected });
    setRoleTarget(null);
  }
  function confirmRemove() {
    if (!removeTarget) return;
    removeMember.mutate(removeTarget.id);
    setRemoveTarget(null);
  }
  function confirmAdd() {
    if (!orgId) return;
    const ids = Object.keys(addSelected);
    for (const profileId of ids) {
      addMember.mutate({ orgId, departmentId: deptId, profileId, role: addRole });
    }
    setAddOpen(false);
  }
  function togglePick(profileId: string) {
    setAddSelected((sel) => {
      const next = { ...sel };
      if (next[profileId]) delete next[profileId];
      else next[profileId] = true;
      return next;
    });
  }

  const addCount = Object.keys(addSelected).length;
  const deptColor = dept?.color ?? "var(--blue-500)";
  const deptName = dept?.name ?? "Department";

  // ----- header avatar (the signed-in user) -----
  const meInitials = me ? initials(me.profile.full_name, me.profile.email) : "··";
  const meColor = me?.profile.avatar_color ?? "var(--blue-600)";

  // ----- driven state (loading skeleton / empty / filled) -----
  const state: "loading" | "empty" | "filled" = deptLoading
    ? "loading"
    : members.length === 0
      ? "empty"
      : "filled";

  function roleBadge(role: DeptRole) {
    const r = ROLES[role];
    return (
      <span className={`rbadge ${role}`}>
        <Icon name={r.icon} />
        {r.nm}
      </span>
    );
  }

  function moreMenu(m: Member) {
    const open = openMenu === m.id;
    return (
      <div className={`t-more${open ? " open" : ""}${open && menuUp ? " up" : ""}`}>
        <button
          className="t-more-btn"
          aria-haspopup="menu"
          aria-label="Member actions"
          onClick={(e) => toggleMenu(m.id, e)}
        >
          <Icon name="more-horizontal" />
        </button>
        <div className="t-menu" role="menu">
          <div className="t-opt" onClick={viewMemberTasks}>
            <Icon name="list-checks" />
            View assigned tasks
          </div>
          <div className="t-opt" onClick={() => openRoleModal(m)}>
            <Icon name="user-cog" />
            Change role…
          </div>
          <div className="t-sep" />
          <div className="t-opt danger" onClick={() => openRemoveModal(m)}>
            <Icon name="user-minus" />
            Remove from department
          </div>
        </div>
      </div>
    );
  }

  function loadCell(profileId: string) {
    const active = workload[profileId] ?? 0;
    const m = loadMeta(active);
    return (
      <>
        <div className="wl-bar">
          <div className={`wl-fill ${m.cls}`} style={{ width: `${m.pct}%` }} />
        </div>
        <span className="t-count">
          <b>{active}</b> active
        </span>
      </>
    );
  }

  // ---- permission gate: non-managers see a permission empty state ----
  if (!deptLoading && !canManage) {
    return (
      <>
        <header className="topbar">
          <div className="mgr-head">
            <span className="mgr-dept">
              <span className="sw" style={{ background: deptColor }} />
              <span className="nm">{deptName}</span>
            </span>
            <span className="mgr-tag">Manager view</span>
          </div>
          <div className="spacer" />
          <span className="avatar sm" style={{ background: meColor }}>
            {meInitials}
          </span>
        </header>
        <div className="page">
          <div className="page-inner">
            <div className="scr-team">
              <div className="team-empty" style={{ display: "block" }}>
                <div className="empty">
                  <div className="art">
                    <Icon name="lock" />
                  </div>
                  <div className="et">You can&apos;t manage this team</div>
                  <div className="es">
                    Only an Owner or PM of {deptName} — or an organization Admin — can add members,
                    change roles, or remove people from this department.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <header className="topbar">
        <div className="mgr-head">
          <span className="mgr-dept">
            <span className="sw" style={{ background: deptColor }} />
            <span className="nm">{deptName}</span>
          </span>
          <span className="mgr-tag">Manager view</span>
        </div>
        <div className="spacer" />
        <span className="avatar sm" style={{ background: meColor }}>
          {meInitials}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="scr-team" data-state={state} data-view={view}>
            {/* ===== PAGE HEADER ===== */}
            <div className="tm-head">
              <span className="ttl">Team</span>
              <span className="cnt">{members.length}</span>
              <div className="spacer" />
              <div className="seg" role="tablist" aria-label="View">
                <button
                  className={view === "list" ? "active" : ""}
                  aria-label="List view"
                  onClick={() => setView("list")}
                >
                  <Icon name="list" />
                </button>
                <button
                  className={view === "grid" ? "active" : ""}
                  aria-label="Grid view"
                  onClick={() => setView("grid")}
                >
                  <Icon name="layout-grid" />
                </button>
              </div>
              <button className="btn btn-primary" onClick={openAddModal}>
                <Icon name="user-plus" />
                Add member
              </button>
            </div>

            {/* ===== LIST VIEW ===== */}
            <div className="team-list">
              <div className="t-head">
                <span>Member</span>
                <span>Dept role</span>
                <span>Title</span>
                <span>Workload</span>
                <span />
              </div>
              <div>
                {members.map((m) => {
                  const p = m.profile;
                  const isYou = p.id === myProfileId;
                  return (
                    <div className="t-row" key={m.id}>
                      <div className="t-who">
                        <span className="avatar sm" style={{ background: p.avatar_color }}>
                          {initials(p.full_name, p.email)}
                        </span>
                        <span className="nm">{p.full_name || p.email}</span>
                        {isYou && <span className="you">You</span>}
                      </div>
                      <div className="t-role">{roleBadge(m.role)}</div>
                      <div className="t-org">{ORG_ROLE_LABEL[p.org_role] ?? p.org_role}</div>
                      <div className="t-load">{loadCell(p.id)}</div>
                      {moreMenu(m)}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ===== GRID VIEW ===== */}
            <div className="team-grid">
              {members.map((m) => {
                const p = m.profile;
                const isYou = p.id === myProfileId;
                const active = workload[p.id] ?? 0;
                const meta = loadMeta(active);
                return (
                  <div className="t-card" key={m.id}>
                    <div className="tc-top">
                      <span className="avatar lg" style={{ background: p.avatar_color }}>
                        {initials(p.full_name, p.email)}
                      </span>
                      <div className="tc-id">
                        <div className="tc-name">
                          <span className="nm">{p.full_name || p.email}</span>
                          {isYou && <span className="you">You</span>}
                        </div>
                        <div className="tc-org">{ORG_ROLE_LABEL[p.org_role] ?? p.org_role}</div>
                      </div>
                      {moreMenu(m)}
                    </div>
                    <div>{roleBadge(m.role)}</div>
                    <div className="tc-foot">
                      <div className="lab">
                        <span>Workload</span>
                        <span className="t-count">
                          <b>{active}</b> active
                        </span>
                      </div>
                      <div className="wl-bar">
                        <div className={`wl-fill ${meta.cls}`} style={{ width: `${meta.pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ===== LOADING SKELETON ===== */}
            <div className="team-skel" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div className="sk-row" key={i}>
                  <div className="who">
                    <div className="sk av" />
                    <div className="sk nm" />
                  </div>
                  <div className="sk pill" style={{ width: 64 }} />
                  <div className="sk org" />
                  <div className="sk bar" />
                  <div />
                </div>
              ))}
            </div>

            {/* ===== EMPTY STATE ===== */}
            <div className="team-empty">
              <div className="empty">
                <div className="art">
                  <Icon name="users" />
                </div>
                <div className="et">No members yet</div>
                <div className="es">
                  This department has no people on it. Add members from your organization to assign
                  them tasks and route hand-offs through {deptName}.
                </div>
                <button className="btn btn-primary ea" onClick={openAddModal}>
                  <Icon name="user-plus" />
                  Add member
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================== ADD MEMBER — people picker ===================== */}
      {addOpen && (
        <div
          className="backdrop scr-team-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAddOpen(false);
          }}
        >
          <div className="modal tm-modal-md" role="dialog" aria-modal="true">
            <div className="tm-mhead">
              <div>
                <div className="tm-mt">
                  Add member to <span className="dn">{deptName}</span>
                </div>
                <div className="tm-ms">
                  Pick people from your organization. They&apos;ll be added with the role you choose.
                </div>
              </div>
              <button className="close" aria-label="Close" onClick={() => setAddOpen(false)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="tm-mbody">
              <div className="tm-search">
                <Icon name="search" />
                <input
                  ref={addSearchRef}
                  type="text"
                  placeholder="Search people by name or @handle…"
                  aria-label="Search people"
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                />
              </div>
              <div className="tm-picker">
                {available.length === 0 ? (
                  <div className="tm-pempty">
                    Everyone in your organization is already on this department.
                  </div>
                ) : availableFiltered.length === 0 ? (
                  <div className="tm-pempty">No people match your search.</div>
                ) : (
                  availableFiltered.map((p) => (
                    <div
                      key={p.id}
                      className={`tm-prow${addSelected[p.id] ? " sel" : ""}`}
                      onClick={() => togglePick(p.id)}
                    >
                      <span className="cbx">
                        <Icon name="check" />
                      </span>
                      <span className="avatar sm" style={{ background: p.avatar_color }}>
                        {initials(p.full_name, p.email)}
                      </span>
                      <div className="who">
                        <div className="nm">{p.full_name || p.email}</div>
                        <div className="hd">@{handleOf(p.email)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="tm-foot">
              <div className="role-pick">
                <label htmlFor="add-role">Add as</label>
                <select
                  className="select"
                  id="add-role"
                  value={addRole}
                  onChange={(e) => setAddRole(e.target.value as DeptRole)}
                >
                  <option value="member">Member</option>
                  <option value="pm">PM</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <div className="foot-r">
                <button className="btn btn-secondary" onClick={() => setAddOpen(false)}>
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  disabled={addCount === 0 || addMember.isPending}
                  onClick={confirmAdd}
                >
                  <Icon name="user-plus" />
                  <span>{addCount === 0 ? "Add" : `Add ${addCount} member${addCount === 1 ? "" : "s"}`}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== CHANGE ROLE ===================== */}
      {roleTarget && (
        <div
          className="backdrop scr-team-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRoleTarget(null);
          }}
        >
          <div className="modal tm-modal-sm" role="dialog" aria-modal="true">
            <div className="tm-mhead">
              <div className="tm-mt">Change role</div>
              <button className="close" aria-label="Close" onClick={() => setRoleTarget(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="tm-mbody">
              <div className="tm-member">
                <span className="avatar lg" style={{ background: roleTarget.profile.avatar_color }}>
                  {initials(roleTarget.profile.full_name, roleTarget.profile.email)}
                </span>
                <div className="who2">
                  <div className="nm">{roleTarget.profile.full_name || roleTarget.profile.email}</div>
                  <div className="sub">{ORG_ROLE_LABEL[roleTarget.profile.org_role] ?? roleTarget.profile.org_role}</div>
                </div>
              </div>
              <div className="tm-roles">
                {ROLE_OPTIONS.map((o) => (
                  <div
                    key={o.role}
                    className={`tm-role-opt${roleSelected === o.role ? " sel" : ""}`}
                    onClick={() => setRoleSelected(o.role)}
                  >
                    <span className="radio" />
                    <div className="rt">
                      <div className="rn">
                        <span className="rname">{ROLES[o.role].nm}</span>
                        <span className={`rbadge ${o.role}`}>
                          <Icon name={o.icon} />
                          {ROLES[o.role].nm}
                        </span>
                      </div>
                      <div className="rd">{o.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="tm-foot">
              <div className="foot-r">
                <button className="btn btn-secondary" onClick={() => setRoleTarget(null)}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={saveRole} disabled={updateRole.isPending}>
                  <Icon name="check" />
                  Save role
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== REMOVE FROM DEPARTMENT ===================== */}
      {removeTarget && (
        <div
          className="backdrop scr-team-modal"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRemoveTarget(null);
          }}
        >
          <div className="modal tm-modal-sm" role="dialog" aria-modal="true">
            <div className="tm-mhead">
              <div className="tm-mt">Remove from {deptName}?</div>
              <button className="close" aria-label="Close" onClick={() => setRemoveTarget(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="tm-mbody">
              <div className="tm-member">
                <span className="avatar lg" style={{ background: removeTarget.profile.avatar_color }}>
                  {initials(removeTarget.profile.full_name, removeTarget.profile.email)}
                </span>
                <div className="who2">
                  <div className="nm">{removeTarget.profile.full_name || removeTarget.profile.email}</div>
                  <div className="sub">{ORG_ROLE_LABEL[removeTarget.profile.org_role] ?? removeTarget.profile.org_role}</div>
                </div>
              </div>
              <div className="tm-remove-note">
                <Icon name="alert-triangle" />
                <div>
                  <div className="rn-t">
                    {(() => {
                      const n = workload[removeTarget.profile.id] ?? 0;
                      return n > 0
                        ? `This unassigns ${n} open task${n === 1 ? "" : "s"}`
                        : "No open tasks to reassign";
                    })()}
                  </div>
                  <div className="rn-s">
                    Their assigned {deptName} tasks become unassigned and will need re-routing. They
                    keep their organization account and any other department memberships.
                  </div>
                </div>
              </div>
            </div>
            <div className="tm-foot">
              <div className="foot-r">
                <button className="btn btn-secondary" onClick={() => setRemoveTarget(null)}>
                  Cancel
                </button>
                <button
                  className="btn btn-danger"
                  onClick={confirmRemove}
                  disabled={removeMember.isPending}
                >
                  <Icon name="user-minus" />
                  Remove member
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
