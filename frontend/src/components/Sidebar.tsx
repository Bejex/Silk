"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { BrandMark } from "@/components/BrandMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import {
  useNotifications,
  useProjects,
  useDepartments,
  useHandoffs,
} from "@/hooks/queries";
import { usePermissions } from "@/hooks/usePermissions";
import { initials } from "@/lib/format";

type NavItem = { key: string; label: string; icon: string; href?: string; count?: number };
type NavGroup = { label: string; items: NavItem[] };

function withCount(item: NavItem, count: number | undefined): NavItem {
  if (count == null || count <= 0) return { ...item, count: undefined };
  return { ...item, count };
}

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
  canManageDepartments: boolean;
  canManageSettings: boolean;
  projectCount: number;
  deptCount: number;
  pendingHandoffs: number;
  unread: number;
}): NavGroup[] {
  const {
    isShareholder,
    canManageUsers,
    canManageRoles,
    canManageDepartments,
    canManageSettings,
    projectCount,
    deptCount,
    pendingHandoffs,
    unread,
  } = params;
  const groups: NavGroup[] = [];

  const workspaceItems: NavItem[] = [
    { key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" },
    withCount({ key: "projects", label: "Projects", icon: "folder-kanban", href: "/projects" }, projectCount),
    // The /departments page is admin-only (guardOrgPermission("departments.manage")).
    // Only show the link to users who can actually open it, otherwise the route guard
    // redirects them to "/" and it looks like Portfolio was clicked.
    ...(canManageDepartments
      ? [withCount({ key: "departments", label: "Departments", icon: "building-2", href: "/departments" }, deptCount)]
      : []),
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

  if (adminItems.length) {
    groups.push({ label: "Admin", items: adminItems });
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
    // We drive the active highlight ourselves via `active` (see resolveActiveKey).
    // Disable TanStack Router's automatic `active` class, otherwise the "/" Portfolio
    // link — which matches every path under the default non-exact rule — stays
    // highlighted on every route.
    return (
      <Link className={className} to={item.href} activeProps={{}}>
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

  const [wsOpen, setWsOpen] = useState(false);
  const orgRef = useRef<HTMLDivElement>(null);
  const unread = useNotifications().data?.unreadCount ?? 0;
  const projectCount = useProjects().data?.projects.length ?? 0;
  const deptCount = useDepartments().data?.length ?? 0;
  const pendingHandoffs =
    useHandoffs().data?.filter((h) => h.status === "pending").length ?? 0;

  const {
    can,
    canManageUsers,
    canManageRoles,
    canManageDepartments,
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
        canManageDepartments,
        canManageSettings,
        projectCount,
        deptCount,
        pendingHandoffs,
        unread,
      }),
    [
      isShareholder,
      canManageUsers,
      canManageRoles,
      canManageDepartments,
      canManageSettings,
      projectCount,
      deptCount,
      pendingHandoffs,
      unread,
    ],
  );

  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const activeKey = resolveActiveKey(pathname, allItems);

  const displayName = me?.full_name?.trim() || me?.email || "Account";
  const userInitial = initials(me?.full_name, me?.email);
  const avatarColor = me?.avatar_color ?? "var(--accent)";

  useEffect(() => {
    if (!wsOpen) return;
    const close = () => setWsOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [wsOpen]);

  return (
    <aside className="sidebar">
      <div className="sb-top">
        <div className="sb-brand">
          <BrandMark />
          <span className="nm">Orbit</span>
        </div>

        <div
          ref={orgRef}
          className={`sb-org${wsOpen ? " open" : ""}`}
          role="button"
          data-testid="user-menu"
          onClick={(e) => {
            e.stopPropagation();
            setWsOpen((v) => !v);
          }}
        >
          <span className="ico" style={{ background: avatarColor }}>
            {userInitial}
          </span>
          <span className="meta">
            <span className="o">{displayName}</span>
          </span>
          <Icon name="chevrons-up-down" className="chev" size={14} />
        </div>
        <WorkspaceMenu
          open={wsOpen}
          onClose={() => setWsOpen(false)}
          anchorRef={orgRef}
        />
      </div>

      <div className="sb-body">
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
      </div>
    </aside>
  );
}
