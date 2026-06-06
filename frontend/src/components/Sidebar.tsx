"use client";

import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { BrandMark } from "@/components/BrandMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import { useTheme } from "@/components/ThemeProvider";
import {
  useNotifications,
  useProfiles,
  useOrg,
  useProjects,
  useDepartments,
  useHandoffs,
} from "@/hooks/queries";
import { usePermissions } from "@/hooks/usePermissions";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import { signOut } from "@/lib/auth";

const ROLE_BLURB: Record<string, string> = {
  admin: "Workspace admin",
  shareholder: "Board observer",
  member: "Member",
};

const ORG_SUB: Record<string, string> = {
  admin: "Admin · Settings",
  shareholder: "Board & oversight",
  member: "Workspace",
};

type NavItem = { key: string; label: string; icon: string; href?: string; count?: number };
type NavGroup = { label: string; items: NavItem[] };

function withCount(item: NavItem, count: number | undefined): NavItem {
  if (count == null || count <= 0) return { ...item, count: undefined };
  return { ...item, count };
}

/** Longest-prefix wins so /departments/$id/manage highlights Overview, not Departments. */
function resolveActiveKey(pathname: string, items: NavItem[]): string | null {
  const linked = items.filter((item): item is NavItem & { href: string } => Boolean(item.href));
  linked.sort((a, b) => b.href.length - a.href.length);
  for (const item of linked) {
    if (item.href === "/") {
      if (pathname === "/") return item.key;
      continue;
    }
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      return item.key;
    }
    // /settings redirects to notification prefs — keep Workspace nav active.
    if (item.key === "workspace" && pathname === "/settings") {
      return item.key;
    }
  }
  return null;
}

function buildNavGroups(params: {
  isShareholder: boolean;
  canManageUsers: boolean;
  canManageRoles: boolean;
  canManageSettings: boolean;
  canManageDepartments: boolean;
  manageDeptId: string | null;
  projectCount: number;
  deptCount: number;
  pendingHandoffs: number;
  unread: number;
}): NavGroup[] {
  const {
    isShareholder,
    canManageUsers,
    canManageRoles,
    canManageSettings,
    canManageDepartments,
    manageDeptId,
    projectCount,
    deptCount,
    pendingHandoffs,
    unread,
  } = params;
  const groups: NavGroup[] = [];

  const workspaceItems: NavItem[] = [
    ...(isShareholder
      ? [{ key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" }]
      : [{ key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" }]),
    withCount({ key: "projects", label: "Projects", icon: "folder-kanban", href: "/projects" }, projectCount),
    withCount({ key: "departments", label: "Departments", icon: "building-2", href: "/departments" }, deptCount),
    withCount(
      { key: "handoffs", label: "Hand-offs", icon: "arrow-right-left", href: "/handoffs" },
      pendingHandoffs,
    ),
    withCount(
      { key: "notifications", label: "Notifications", icon: "bell", href: "/notifications" },
      unread,
    ),
  ];

  groups.push({
    label: isShareholder ? "Oversight" : "Workspace",
    items: workspaceItems,
  });

  const adminItems: NavItem[] = [];
  if (canManageUsers) adminItems.push({ key: "people", label: "People", icon: "users-round", href: "/users" });
  if (canManageRoles || canManageSettings)
    adminItems.push({ key: "roles", label: "Roles & access", icon: "shield-check", href: "/roles" });
  if (canManageSettings)
    adminItems.push({ key: "workspace", label: "Workspace", icon: "settings", href: "/settings/notifications" });
  if (canManageDepartments && !adminItems.some((i) => i.key === "departments"))
    adminItems.push({ key: "departments-admin", label: "Departments", icon: "building-2", href: "/departments" });

  if (adminItems.length) {
    groups.push({ label: "Admin", items: adminItems });
  }

  if (manageDeptId) {
    groups.push({
      label: "Manage",
      items: [
        {
          key: "overview",
          label: "Overview",
          icon: "gauge",
          href: `/departments/${manageDeptId}/manage`,
        },
      ],
    });
  }

  return groups;
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const inner = (
    <>
      <Icon name={item.icon} />
      {item.label}
      {item.count != null && <span className="count">{item.count}</span>}
    </>
  );
  const className = `side-link${active ? " active" : ""}`;
  if (item.href) {
    return (
      <Link className={className} to={item.href}>
        {inner}
      </Link>
    );
  }
  return (
    <div className={className} style={{ cursor: "default", opacity: 0.7 }} title="Not yet designed">
      {inner}
    </div>
  );
}

export function Sidebar() {
  const pathname = useLocation().pathname ?? "/";
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();

  const [wsOpen, setWsOpen] = useState(false);
  const unread = useNotifications().data?.unreadCount ?? 0;
  const memberCount = useProfiles().data?.length ?? 0;
  const org = useOrg().data;
  const projectCount = useProjects().data?.projects.length ?? 0;
  const deptCount = useDepartments().data?.length ?? 0;
  const pendingHandoffs =
    useHandoffs().data?.filter((h) => h.status === "pending").length ?? 0;

  const {
    can,
    canManageUsers,
    canManageRoles,
    canManageDepartments,
    manageDeptId,
    profile,
  } = usePermissions();
  const me = profile;

  const isShareholder = me?.org_role === "shareholder";
  const canManageSettings = can("organization.settings");

  const groups = useMemo(
    () =>
      buildNavGroups({
        isShareholder,
        canManageUsers,
        canManageRoles,
        canManageSettings,
        canManageDepartments,
        manageDeptId,
        projectCount,
        deptCount,
        pendingHandoffs,
        unread,
      }),
    [
      isShareholder,
      canManageUsers,
      canManageRoles,
      canManageSettings,
      canManageDepartments,
      manageDeptId,
      projectCount,
      deptCount,
      pendingHandoffs,
      unread,
    ],
  );

  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeKey = resolveActiveKey(pathname, allItems);

  const orgName = org?.name ?? "Workspace";
  const orgInitial = orgName.trim().charAt(0).toUpperCase() || "W";
  const orgSub = isShareholder
    ? ORG_SUB.shareholder
    : canManageSettings
      ? ORG_SUB.admin
      : ORG_SUB.member;

  const user = me
    ? {
        initials: initials(me.full_name, me.email),
        color: me.avatar_color,
        name: me.full_name || me.email,
        role: ROLE_BLURB[me.org_role] ?? ORG_ROLE_LABEL[me.org_role] ?? "Member",
      }
    : {
        initials: "U",
        color: "var(--indigo-500)",
        name: "User",
        role: "Member",
      };

  useEffect(() => {
    if (!wsOpen) return;
    const close = () => setWsOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [wsOpen]);

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/login" });
  }

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <BrandMark />
        <span className="nm">Orbit</span>
      </div>

      <div
        className={`sb-org${wsOpen ? " open" : ""}`}
        role="button"
        onClick={(e) => {
          e.stopPropagation();
          setWsOpen((v) => !v);
        }}
      >
        <span className="ico">{orgInitial}</span>
        <span className="meta">
          <span className="o">{orgName}</span>
          <span className="p">{orgSub}</span>
        </span>
        <Icon name="chevrons-up-down" className="chev" size={14} />
      </div>
      <WorkspaceMenu
        open={wsOpen}
        onClose={() => setWsOpen(false)}
        orgName={orgName}
        orgSub={orgSub}
        memberCount={memberCount}
      />

      {groups.map((group) => (
        <div key={group.label}>
          <div className="sb-sec">{group.label}</div>
          <nav className="sb-nav">
            {group.items.map((item) => (
              <NavLink key={item.key} item={item} active={item.key === activeKey} />
            ))}
          </nav>
        </div>
      ))}

      <div className="sb-foot">
        <button
          className="side-link"
          onClick={toggle}
          style={{ border: 0, background: "transparent", width: "100%", textAlign: "left", cursor: "pointer" }}
        >
          <Icon name={theme === "dark" ? "sun" : "moon-star"} />
          Theme · <span>{theme === "dark" ? "Dark" : "Light"}</span>
        </button>
        <div className="user-menu" onClick={handleSignOut} title="Sign out" role="button">
          <span className="avatar sm" style={{ background: user.color }}>
            {user.initials}
          </span>
          <span className="meta">
            <span className="nm">{user.name}</span>
            <span className="role">{user.role}</span>
          </span>
          <Icon name="log-out" className="chev" size={14} />
        </div>
      </div>
    </aside>
  );
}
