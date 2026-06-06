import { createFileRoute } from "@tanstack/react-router"

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { useProfiles, useDepartments, useOrg, useOrgRoles } from "@/hooks/queries";
import { useInviteUser, useUpdateOrgUser } from "@/hooks/mutations";
import { guardOrgPermission } from "@/lib/rbac";
import { initials, relativeTime } from "@/lib/format";
import { LogoUpload } from "@/components/LogoUpload";
import { TopbarAvatar } from "@/components/TopbarAvatar";
import "@/styles/screens/users.css";

/* Org admin · People. Ported from the Orbit prototype: a directory table of
 * org users (search + status filter), an Organization details section, and an
 * "Invite user" modal. Real data drives the table (profiles + departments) and
 * the invite flow (useInviteUser). Org-role editing, the row kebab actions, the
 * org save button and logo upload have no backing mutation yet — kept visually
 * faithful and noted as design gaps. */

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

function UsersAdminPage() {
  const { data: profiles, isLoading } = useProfiles();
  const { data: departments } = useDepartments();
  const { data: org } = useOrg();
  const inviteUser = useInviteUser();
  const updateOrgUser = useUpdateOrgUser();
  const { data: orgRoles = [] } = useOrgRoles();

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
    const display = STATUS_DISPLAY[u.status ?? "active"] ?? "active";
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
        <TopbarAvatar />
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
                  <span>Last active</span>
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
                        roles={orgRoles}
                        userDepts={deptsByProfile.get(u.id) ?? []}
                        open={openKebab === u.id}
                        onToggleKebab={(e) => {
                          e.stopPropagation();
                          setOpenKebab((cur) => (cur === u.id ? null : u.id));
                        }}
                        onRoleChange={(orgRoleId) =>
                          updateOrgUser.mutate({ userId: u.id, orgRoleId })
                        }
                        onDeactivate={() =>
                          updateOrgUser.mutate({ userId: u.id, userStatus: "disabled" })
                        }
                        onReactivate={() =>
                          updateOrgUser.mutate({ userId: u.id, userStatus: "active" })
                        }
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
          roles={orgRoles}
          pending={inviteUser.isPending}
          onClose={() => setInviteOpen(false)}
          onSend={async ({ email, orgRoleId, deptIds }) => {
            await inviteUser.mutateAsync({ email, orgRoleId, deptIds });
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

function DeptChips({ ds }: { ds: { name: string; color: string }[] }) {
  if (ds.length === 0) {
    return (
      <span className="ut-depts">
        <span className="more">—</span>
      </span>
    );
  }
  const shown = ds.slice(0, 2);
  const extra = ds.length - 2;
  return (
    <span className="ut-depts">
      {shown.map((d, i) => (
        <span className="dept" key={i}>
          <span className="sw" style={{ background: d.color }}></span>
          {d.name}
        </span>
      ))}
      {extra > 0 && <span className="more">+{extra}</span>}
    </span>
  );
}

function UserRow({
  user,
  roles,
  userDepts,
  open,
  onToggleKebab,
  onRoleChange,
  onDeactivate,
  onReactivate,
}: {
  user: Profile;
  roles: { id: string; name: string; slug: string | null }[];
  userDepts: { name: string; color: string }[];
  open: boolean;
  onToggleKebab: (e: React.MouseEvent) => void;
  onRoleChange: (orgRoleId: string) => void;
  onDeactivate: () => void;
  onReactivate: () => void;
}) {
  const display = STATUS_DISPLAY[user.status ?? "active"] ?? "active";
  const deact = display === "deactivated";
  const roleId = user.org_role_id ?? roles.find((r) => r.slug === user.org_role)?.id ?? "";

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
          value={roleId}
          disabled={deact}
          onChange={(e) => onRoleChange(e.target.value)}
        >
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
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
      <div className="ut-last">{user.last_seen_at ? relativeTime(user.last_seen_at) : "—"}</div>
      <div className={`ukebab ${open ? "open" : ""}`}>
        <button className="kb" aria-label="More" onClick={onToggleKebab}>
          <Icon name="more-horizontal" />
        </button>
        <div className="menu" onClick={(e) => e.stopPropagation()}>
          {deact ? (
            <div className="opt" onClick={onReactivate}>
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
            <div className="opt danger" onClick={onDeactivate}>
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
  roles,
  pending,
  onClose,
  onSend,
}: {
  departments: Dept[];
  roles: { id: string; name: string; slug: string | null }[];
  pending: boolean;
  onClose: () => void;
  onSend: (v: { email: string; orgRoleId: string; deptIds: string[] }) => void;
}) {
  const [email, setEmail] = useState("");
  const defaultRole = roles.find((r) => r.slug === "member") ?? roles[0];
  const [orgRoleId, setOrgRoleId] = useState(defaultRole?.id ?? "");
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
    onSend({ email: e, orgRoleId, deptIds: [...selected] });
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
              value={orgRoleId}
              onChange={(e) => setOrgRoleId(e.target.value)}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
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

export const Route = createFileRoute("/_layout/users")({
  component: UsersAdminPage,
  beforeLoad: () => guardOrgPermission("users.manage"),
})
