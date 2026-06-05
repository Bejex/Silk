"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { BrandMark } from "@/components/BrandMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { useTheme } from "@/components/ThemeProvider";
import {
  useMe,
  useOrg,
  useProfiles,
  useProjects,
  useDepartments,
  useConversationsUnread,
  useHandoffs,
} from "@/hooks/queries";
import { useRealtimeNotifications, useRealtimeConversations } from "@/hooks/realtime";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const ROLE_BLURB: Record<string, string> = {
  admin: "Workspace admin",
  shareholder: "Board observer",
  member: "Member",
};

/* ------------------------------------------------------------------ *
 * The sidebar nav is driven by the signed-in user's ROLE, not the route.
 * Admin / shareholder / member each get their own group set, and a dept
 * boss (Owner/PM of any dept) gets the extra "Manage" items appended.
 * Live counts (projects/departments/hand-offs/unread) flow in from the
 * query hooks; org + user blocks use the real organization + profile.
 * ------------------------------------------------------------------ */

type NavItem = { key: string; label: string; icon: string; href?: string; count?: number; badge?: number };
type NavGroup = { label: string; items: NavItem[] };

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const inner = (
    <>
      <Icon name={item.icon} />
      {item.label}
      {item.count != null && <span className="count">{item.count}</span>}
      {item.badge != null && <span className="badge-n">{item.badge}</span>}
    </>
  );
  const className = `side-link${active ? " active" : ""}`;
  if (item.href) {
    return (
      <Link className={className} href={item.href}>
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
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { theme, toggle } = useTheme();

  const [wsOpen, setWsOpen] = useState(false);
  const wsRef = useRef<HTMLDivElement>(null);
  const chatUnread = useConversationsUnread().data?.totalUnread ?? 0;
  const memberCount = useProfiles().data?.length ?? 0;

  const meData = useMe().data ?? null;
  const org = useOrg().data ?? null;

  // Live counts for the Projects / Departments nav items. useProjects is already
  // RLS-role-scoped, so each role sees the right project count.
  const projectCount = useProjects().data?.projects?.length || undefined;
  const departmentCount = useDepartments().data?.length || undefined;

  // BUG-3: live pending hand-off count for the manage persona's "Hand-offs" badge.
  // Scope to the viewer's departments so the badge matches the per-department
  // /handoffs inbox (admins with no memberships see 0, matching their empty inbox).
  const myDeptIds = new Set((meData?.memberships ?? []).map((m) => m.department_id));
  const pendingHandoffs = (useHandoffs().data ?? []).filter(
    (h) => h.status === "pending" && myDeptIds.has(h.to_department_id)
  ).length;

  // The department this user manages (first where they're Owner/PM), used to build
  // the manage items' "My team" / "Tasks" hrefs without hardcoding a slug.
  const managerDeptId =
    meData?.memberships.find((m) => m.dept_role === "owner" || m.dept_role === "pm")
      ?.department_id ?? null;

  // Role drives the whole nav (not the route). A dept boss is Owner/PM of any dept.
  const orgRole = meData?.profile?.org_role ?? "member";
  const isAdmin = orgRole === "admin";
  const isShareholder = orgRole === "shareholder";
  const isAnyDeptBoss = (meData?.memberships ?? []).some(
    (m) => m.dept_role === "owner" || m.dept_role === "pm"
  );

  // Live unread badges across the shell: keep the notification + conversation
  // counts current without a refetch (retrofits the bell onto Realtime).
  useRealtimeNotifications();
  useRealtimeConversations();

  // BUG-2: close the workspace menu only when the click lands outside the trigger +
  // menu wrapper (mirror NotificationsBell's mousedown-outside pattern).
  useEffect(() => {
    if (!wsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) setWsOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [wsOpen]);

  // Resolve manage items that depend on live data: inject the "My team" / "Tasks"
  // hrefs from the managed department (inert if the user manages none), and swap the
  // hardcoded hand-offs count for the live pending count (BUG-3).
  const resolveItem = (item: NavItem): NavItem => {
    if (item.key === "team") {
      return managerDeptId ? { ...item, href: `/departments/${managerDeptId}/team` } : item;
    }
    if (item.key === "tasks") {
      return managerDeptId ? { ...item, href: `/departments/${managerDeptId}/tasks` } : item;
    }
    if (item.key === "handoffs") {
      return { ...item, count: pendingHandoffs || undefined };
    }
    return item;
  };

  // Manage items for a department boss, mirroring the old "manage" persona.
  const manageItems: NavItem[] = [
    { key: "overview", label: "Overview", icon: "gauge", href: `/departments/${managerDeptId}/manage` },
    { key: "team", label: "My team", icon: "users" }, // href injected from manager dept
    { key: "tasks", label: "Tasks", icon: "list-checks" }, // href injected from manager dept
    { key: "handoffs", label: "Hand-offs", icon: "arrow-right-left", href: "/handoffs" }, // count = live pending
  ];

  // Build the nav group set from the signed-in user's role.
  let roleGroups: NavGroup[];
  if (isAdmin) {
    roleGroups = [
      {
        label: "Admin",
        items: [
          { key: "my-work", label: "My Work", icon: "circle-user-round", href: "/my-work" },
          { key: "calendar", label: "Calendar", icon: "calendar-days", href: "/calendar" },
          { key: "people", label: "People", icon: "users-round", href: "/users" },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments" },
          { key: "roles", label: "Roles & access", icon: "shield-check", href: "/roles" },
          { key: "workspace", label: "Workspace", icon: "settings", href: "/settings" },
        ],
      },
      { label: "Org", items: [{ key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" }] },
    ];
  } else if (isShareholder) {
    // Board/oversight persona: portfolio + org structure only. No My Work
    // (a shareholder has no assigned tasks) and no separate "Projects" item
    // (it pointed at the same "/" as Portfolio). Messages auto-appends below.
    roleGroups = [
      {
        label: "Oversight",
        items: [
          { key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments", count: departmentCount },
        ],
      },
    ];
  } else {
    roleGroups = [
      {
        label: "Workspace",
        items: [
          { key: "my-work", label: "My Work", icon: "circle-user-round", href: "/my-work" },
          { key: "calendar", label: "Calendar", icon: "calendar-days", href: "/calendar" },
          { key: "projects", label: "Projects", icon: "folder-kanban", href: "/", count: projectCount },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments", count: departmentCount },
          ...(isAnyDeptBoss ? manageItems : []),
        ],
      },
    ];
  }

  // Messages nav item with live unread badge, appended to the last group of any role.
  const messagesItem: NavItem = {
    key: "messages",
    label: "Messages",
    icon: "messages-square",
    href: "/messages",
    badge: chatUnread || undefined,
  };
  const groups: NavGroup[] = roleGroups.map((g, i) =>
    i === roleGroups.length - 1
      ? { ...g, items: [...g.items.map(resolveItem), messagesItem] }
      : { ...g, items: g.items.map(resolveItem) }
  );

  // Which single nav item is active, derived from the route. Portfolio and Projects
  // share href "/", so they're disambiguated by the path prefix; every other item is
  // resolved by longest-matching href prefix so nested routes pick the deepest match.
  const activeKey = (() => {
    if (pathname.startsWith("/messages")) return "messages";
    if (pathname.startsWith("/projects")) return "projects";
    if (pathname === "/") return "portfolio";
    let bestKey = "";
    let bestLen = 0;
    for (const item of groups.flatMap((g) => g.items)) {
      if (item.key === "portfolio" || item.key === "projects") continue; // href "/" handled above
      if (item.href && pathname.startsWith(item.href) && item.href.length > bestLen) {
        bestKey = item.key;
        bestLen = item.href.length;
      }
    }
    return bestKey;
  })();

  // Org block: real organization name + a sub-label derived from the viewer's role.
  const orgName = org?.name ?? "Workspace";
  const orgSub = isAdmin ? "Admin · Settings" : isShareholder ? "Board & oversight" : "Member";
  const orgIco = (orgName[0] ?? "S").toUpperCase();

  // Real signed-in user populates the user block.
  const me = meData?.profile ?? null;
  const user = me
    ? {
        initials: initials(me.full_name, me.email),
        color: me.avatar_color,
        name: me.full_name || me.email,
        role: ROLE_BLURB[me.org_role] ?? ORG_ROLE_LABEL[me.org_role] ?? "Member",
      }
    : { initials: "—", color: "var(--indigo-500)", name: "Loading…", role: orgSub };

  async function signOut() {
    await getSupabaseBrowser().auth.signOut();
    router.push("/login");
  }

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <BrandMark />
        <span className="nm">Silk</span>
      </div>

      {/* BUG-2: ref wraps the trigger + menu so the mousedown-outside listener can
          tell inside from outside. display:contents keeps the layout unchanged. */}
      <div ref={wsRef} style={{ display: "contents" }}>
        <div
          className={`sb-org${wsOpen ? " open" : ""}`}
          role="button"
          onClick={() => setWsOpen((v) => !v)}
        >
          <span className="ico">{orgIco}</span>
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
      </div>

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
        <ConnectionStatus />
        <div className="user-menu" onClick={signOut} title="Sign out" role="button">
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
