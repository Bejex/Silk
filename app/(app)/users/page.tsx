"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useProfiles, useDepartments, useOrg } from "@/hooks/queries";
import { useInviteUser } from "@/hooks/mutations";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import { LogoUpload } from "@/components/LogoUpload";
import "@/styles/screens/users.css";

/* Org admin · People. Ported from the Orbit prototype: a directory table of
 * org users (search + status filter), an Organization details section, and an
 * "Invite user" modal. Real data drives the table (profiles + departments) and
 * the invite flow (useInviteUser). Org-role editing, the row kebab actions, the
 * org save button and logo upload have no backing mutation yet — kept visually
 * faithful and noted as design gaps. */

type OrgRole = "shareholder" | "admin" | "member";
const ROLE_OPTIONS: OrgRole[] = ["shareholder", "admin", "member"];

// DB user_status -> prototype display status (CSS class + filter key + label).
const STATUS_DISPLAY: Record<string, "active" | "invited" | "deactivated"> = {
  active: "active",
  invited: "invited",
  disabled: "deactivated",
};
const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  invited: "Invited",
  deactivated: "Deactivated",
};

type Filter = "all" | "active" | "invited" | "deactivated";

export default function UsersAdminPage() {
  const { data: profiles, isLoading } = useProfiles();
  const { data: departments } = useDepartments();
  const { data: org } = useOrg();
  const inviteUser = useInviteUser();

  const users = profiles ?? [];
  const depts = departments ?? [];

  const [tab, setTab] = useState<"users" | "org">("users");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQuery] = useState("");
  const [openKebab, setOpenKebab] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  // Org name field is editable but has no persist mutation — local-only for now.
  const [orgName, setOrgName] = useState("");
  useEffect(() => {
    if (org?.name != null) setOrgName(org.name);
  }, [org?.name]);

  // profileId -> departments the user belongs to (for the row dept chips).
  const deptsByProfile = useMemo(() => {
    const map = new Map<string, { name: string; color: string }[]>();
    for (const d of depts) {
      for (const m of d.members) {
        const list = map.get(m.profile_id) ?? [];
        list.push({ name: d.name, color: d.color });
        map.set(m.profile_id, list);
      }
    }
    return map;
  }, [depts]);

  // Close any open kebab menu on outside click.
  useEffect(() => {
    if (!openKebab) return;
    const onDoc = () => setOpenKebab(null);
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [openKebab]);

  const filtered = users.filter((u) => {
    const display = STATUS_DISPLAY[u.status] ?? "active";
    if (filter !== "all" && display !== filter) return false;
    if (q) {
      const hay = `${u.full_name ?? ""} ${u.email}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <>
      <header className="topbar scr-users">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              fontSize: "var(--t-h2)",
              fontWeight: "var(--w-bold)",
              letterSpacing: "-0.02em",
              color: "var(--fg)",
            }}
          >
            People
          </span>
          <span
            style={{
              fontSize: "var(--t-micro)",
              fontWeight: "var(--w-semibold)",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "var(--accent-text)",
              background: "var(--accent-tint)",
              border: "1px solid var(--accent-tint-bd)",
              padding: "3px 8px",
              borderRadius: "var(--r-full)",
            }}
          >
            Admin
          </span>
        </div>
        <div className="spacer"></div>
        <button className="btn btn-primary" onClick={() => setInviteOpen(true)}>
          <Icon name="user-plus" />
          Invite user
        </button>
        <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>
          DK
        </span>
      </header>

      {/* sub-tabs */}
      <div className="adm-tabs scr-users">
        <div
          className={`adm-tab ${tab === "users" ? "active" : ""}`}
          onClick={() => setTab("users")}
        >
          <Icon name="users" />
          Users<span className="n">{isLoading ? "—" : users.length}</span>
        </div>
        <div className={`adm-tab ${tab === "org" ? "active" : ""}`} onClick={() => setTab("org")}>
          <Icon name="building" />
          Organization
        </div>
      </div>

      <div className="page scr-users">
        <div className="page-inner">
          {/* USERS */}
          <div className={`adm-pane ${tab === "users" ? "show" : ""}`}>
            <div className="utoolbar">
              <div className="usearch">
                <Icon name="search" />
                <input
                  placeholder="Search by name or email"
                  value={q}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="useg">
                {(["all", "active", "invited", "deactivated"] as Filter[]).map((f) => (
                  <button
                    key={f}
                    className={filter === f ? "on" : ""}
                    onClick={() => setFilter(f)}
                  >
                    {f === "all" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
              <span style={{ marginLeft: "auto", fontSize: "var(--t-xs)", color: "var(--fg-soft)" }}>
                {isLoading ? "—" : users.length} users
              </span>
            </div>
            <div className="utable-scroll">
              <div className="utable">
                <div className="ut-head">
                  <span>User</span>
                  <span>Email</span>
                  <span>Org role</span>
                  <span>Departments</span>
                  <span>Status</span>
                  <span></span>
                </div>
                <div>
                  {isLoading ? (
                    <div
                      style={{
                        padding: "28px 16px",
                        textAlign: "center",
                        color: "var(--fg-muted)",
                        fontSize: "var(--t-sm)",
                      }}
                    >
                      Loading users…
                    </div>
                  ) : filtered.length === 0 ? (
                    <div
                      style={{
                        padding: "28px 16px",
                        textAlign: "center",
                        color: "var(--fg-muted)",
                        fontSize: "var(--t-sm)",
                      }}
                    >
                      No users match.
                    </div>
                  ) : (
                    filtered.map((u) => (
                      <UserRow
                        key={u.id}
                        user={u}
                        userDepts={deptsByProfile.get(u.id) ?? []}
                        open={openKebab === u.id}
                        onToggleKebab={(e) => {
                          e.stopPropagation();
                          setOpenKebab((cur) => (cur === u.id ? null : u.id));
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ORGANIZATION */}
          <div className={`adm-pane ${tab === "org" ? "show" : ""}`}>
            <div className="org-wrap">
              <div className="org-card">
                <div className="ch">Organization</div>
                <div className="cd">These details appear across the workspace and on invites.</div>
                {org && (
                  <LogoUpload
                    orgId={org.id}
                    orgInitial={(org.name?.[0] ?? "N").toUpperCase()}
                    currentLogoUrl={org.logo_url}
                  />
                )}
              </div>

              <div className="org-card">
                <div className="org-field">
                  <label htmlFor="org-name">Organization name</label>
                  <input
                    id="org-name"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </div>
                <div className="org-field">
                  <label htmlFor="org-domain">Primary domain</label>
                  <input id="org-domain" value="northwind.co" disabled />
                  <div className="sub">Verified domain · contact support to change.</div>
                </div>
                <div className="org-foot">
                  <button className="btn btn-primary">
                    <Icon name="check" />
                    Save changes
                  </button>
                  <button className="btn btn-ghost">Cancel</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* invite modal */}
      {inviteOpen && (
        <InviteModal
          departments={depts}
          pending={inviteUser.isPending}
          onClose={() => setInviteOpen(false)}
          onSend={async ({ email, orgRole, deptIds }) => {
            await inviteUser.mutateAsync({ email, orgRole, deptIds });
            setInviteOpen(false);
            setFilter("all");
          }}
        />
      )}
    </>
  );
}

/* ------------------------------- table row ------------------------------- */

type Profile = ReturnType<typeof useProfiles>["data"] extends (infer T)[] | undefined ? T : never;

// Hard ceiling on chips shown inline; gap (px) matches .ut-depts `gap` in CSS.
const DEPT_CEIL = 3;
const DEPT_GAP = 5;

/* Department chips on one line. Renders every chip + a probe "+N" off-screen,
 * measures the cell and each chip's natural width, then keeps only as many
 * chips as fit (capped at DEPT_CEIL, minimum 1) and collapses the remainder
 * into a single "+N" chip with a hover/focus popover. Ported from the Orbit
 * prototype's fitCell() algorithm. Re-fits on cell resize and once Inter loads
 * (font metrics shift chip widths). */
function DeptChips({ ds }: { ds: { name: string; color: string }[] }) {
  const cellRef = useRef<HTMLSpanElement>(null);
  // How many chips fit; null = not measured yet (render all, hidden, to size).
  const [shownCount, setShownCount] = useState<number | null>(null);
  const [loneTrunc, setLoneTrunc] = useState(false);
  // Last measured cell width — lets the resize observer ignore the layout shift
  // caused by our own collapse (cell width is stable; only real resizes re-fit).
  const lastWidthRef = useRef(0);

  // Measure only while the full pre-measurement layout (every chip + the "+N"
  // probe) is mounted, i.e. shownCount === null. Once collapsed, c.children no
  // longer contains a node per `ds` entry, so reading them here would throw.
  useLayoutEffect(() => {
    if (shownCount !== null || ds.length === 0) return;
    const c = cellRef.current;
    if (!c) return;
    const cellW = c.clientWidth;
    if (cellW < 40) return; // not laid out yet — a later observer pass fits it.
    lastWidthRef.current = cellW;

    const kids = c.children;
    // Children are ds.length chips followed by the probe "+N" (last node).
    const probe = kids[ds.length] as HTMLElement | undefined;
    if (!probe) return; // full layout not rendered yet
    const moreW = probe.offsetWidth;
    const widths: number[] = [];
    for (let k = 0; k < ds.length; k++) {
      const kid = kids[k] as HTMLElement | undefined;
      if (!kid) return; // layout incomplete — skip this pass
      widths.push(kid.offsetWidth);
    }

    let used = 0;
    let shown = 0;
    for (let i = 0; i < ds.length && i < DEPT_CEIL; i++) {
      const w = widths[i] + (i > 0 ? DEPT_GAP : 0);
      const moreAfter = i < ds.length - 1;
      const reserve = moreAfter ? moreW + DEPT_GAP : 0;
      if (used + w + reserve <= cellW) {
        used += w;
        shown++;
      } else break;
    }
    if (shown === 0) shown = 1; // always show at least one chip

    const hiddenCount = ds.length - shown;
    // Lone chip wider than the cell (minus the +N reserve) → allow ellipsis.
    const lone =
      shown === 1 && widths[0] > cellW - (hiddenCount > 0 ? moreW + DEPT_GAP : 0);

    setShownCount(shown);
    setLoneTrunc(lone);
  }, [ds, shownCount]);

  // Re-enter measurement mode (render the full layout) on a real cell resize or
  // once Inter loads. The width guard ignores the layout change our own collapse
  // causes, so this never feedback-loops with the measure effect above.
  useEffect(() => {
    const cell = cellRef.current;
    if (!cell) return;
    const ro = new ResizeObserver(() => {
      if (Math.abs(cell.clientWidth - lastWidthRef.current) > 1) setShownCount(null);
    });
    ro.observe(cell);
    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) setShownCount(null);
      });
    }
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, []);

  if (ds.length === 0) {
    return (
      <span className="ut-depts" ref={cellRef}>
        <span className="ut-none">—</span>
      </span>
    );
  }

  // Pre-measurement: render every chip + a probe "+N" so widths can be read.
  if (shownCount === null) {
    return (
      <span className="ut-depts" ref={cellRef}>
        {ds.map((d, i) => (
          <DeptChip key={i} dept={d} />
        ))}
        <span className="more">+{ds.length}</span>
      </span>
    );
  }

  const shown = ds.slice(0, shownCount);
  const hidden = ds.slice(shownCount);
  return (
    <span className="ut-depts" ref={cellRef}>
      {shown.map((d, i) => (
        <DeptChip key={i} dept={d} trunc={i === 0 && loneTrunc} />
      ))}
      {hidden.length > 0 && (
        <span className="more-wrap" tabIndex={0}>
          <span className="more">+{hidden.length}</span>
          <span className="more-pop">
            <span className="ph">{hidden.length} more</span>
            {hidden.map((d, i) => (
              <DeptChip key={i} dept={d} />
            ))}
          </span>
        </span>
      )}
    </span>
  );
}

function DeptChip({ dept, trunc }: { dept: { name: string; color: string }; trunc?: boolean }) {
  return (
    <span className={`dept${trunc ? " trunc" : ""}`}>
      <span className="sw" style={{ background: dept.color }}></span>
      <span className="nm">{dept.name}</span>
    </span>
  );
}

function UserRow({
  user,
  userDepts,
  open,
  onToggleKebab,
}: {
  user: Profile;
  userDepts: { name: string; color: string }[];
  open: boolean;
  onToggleKebab: (e: React.MouseEvent) => void;
}) {
  const display = STATUS_DISPLAY[user.status] ?? "active";
  const deact = display === "deactivated";
  // Local-only role display: no profile-role mutation hook exists yet.
  const [role, setRole] = useState<OrgRole>(user.org_role as OrgRole);

  return (
    <div className={`ut-row ${deact ? "deact" : ""}`}>
      <div className="uu">
        <span className="avatar sm" style={{ background: user.avatar_color }}>
          {initials(user.full_name, user.email)}
        </span>
        <span className="nm">{user.full_name ?? user.email}</span>
      </div>
      <div className="ut-email">{user.email}</div>
      <div>
        <select
          className="org-role"
          value={role}
          disabled={deact}
          onChange={(e) => setRole(e.target.value as OrgRole)}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {ORG_ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </div>
      <DeptChips ds={userDepts} />
      <div>
        <span className={`ustat ${display}`}>
          <span className="d"></span>
          {STATUS_LABEL[display]}
        </span>
      </div>
      <div className={`ukebab ${open ? "open" : ""}`}>
        <button className="kb" aria-label="More" onClick={onToggleKebab}>
          <Icon name="more-horizontal" />
        </button>
        <div className="menu" onClick={(e) => e.stopPropagation()}>
          {deact ? (
            <div className="opt">
              <Icon name="user-check" />
              Reactivate
            </div>
          ) : (
            <div className="opt">
              <Icon name="mail" />
              Resend invite
            </div>
          )}
          <div className="opt">
            <Icon name="key-round" />
            Reset password
          </div>
          <div className="sep"></div>
          {!deact && (
            <div className="opt danger">
              <Icon name="user-x" />
              Deactivate
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ invite modal ----------------------------- */

type Dept = ReturnType<typeof useDepartments>["data"] extends (infer T)[] | undefined ? T : never;

function InviteModal({
  departments,
  pending,
  onClose,
  onSend,
}: {
  departments: Dept[];
  pending: boolean;
  onClose: () => void;
  onSend: (v: { email: string; orgRole: OrgRole; deptIds: string[] }) => void;
}) {
  const [email, setEmail] = useState("");
  const [orgRole, setOrgRole] = useState<OrgRole>("member");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggleDept = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = () => {
    const e = email.trim();
    if (!e || !/.+@.+\..+/.test(e)) return;
    onSend({ email: e, orgRole, deptIds: [...selected] });
  };

  return (
    <div
      className="backdrop show scr-users"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="cmodal">
        <div className="cm-head">
          <span className="t">Invite user</span>
          <button className="close" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="cm-body">
          <div className="fieldc">
            <label htmlFor="inv-email">Email address</label>
            <input
              className="inp"
              id="inv-email"
              type="email"
              placeholder="name@northwind.co"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
            />
          </div>
          <div className="fieldc">
            <label htmlFor="inv-role">Org role</label>
            <select
              className="sel2"
              id="inv-role"
              value={orgRole}
              onChange={(e) => setOrgRole(e.target.value as OrgRole)}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {ORG_ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="fieldc">
            <label>
              Departments <span className="opt">· optional</span>
            </label>
            <div className="dept-pills">
              {departments.map((d) => (
                <button
                  key={d.id}
                  className={`dpill ${selected.has(d.id) ? "on" : ""}`}
                  onClick={() => toggleDept(d.id)}
                >
                  <span className="sw" style={{ background: d.color }}></span>
                  {d.name}
                  <Icon name="check" className="ck" />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="cm-foot">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={submit}
            disabled={pending || !email.trim()}
          >
            <Icon name="send" />
            Send invite
          </button>
        </div>
      </div>
    </div>
  );
}
