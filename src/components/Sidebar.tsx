"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { BrandMark } from "@/components/BrandMark";
import { WorkspaceMenu } from "@/components/WorkspaceMenu";
import { useTheme } from "@/components/ThemeProvider";
import { useMe, useNotifications, useProfiles } from "@/hooks/queries";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const ROLE_BLURB: Record<string, string> = {
  admin: "Workspace admin",
  shareholder: "Board observer",
  member: "Member",
};

/* ------------------------------------------------------------------ *
 * The prototype has three sidebar personas. We reproduce all three and
 * pick one from the current route. Items with a real designed target
 * link; items whose target screen isn't designed are inert stubs
 * (recorded in docs/design-gaps). Org/user blocks use the design's
 * values per persona; Phase E swaps in live profile data.
 * ------------------------------------------------------------------ */

type NavItem = { key: string; label: string; icon: string; href?: string; count?: number };
type NavGroup = { label: string; items: NavItem[] };
type OrgBlock = { ico: string; color?: string; name: string; sub: string };
type UserBlock = { initials: string; color: string; name: string; role: string };
type Variant = "oversight" | "admin" | "manage";

const VARIANTS: Record<Variant, { org: OrgBlock; user: UserBlock; groups: NavGroup[]; showTheme: boolean }> = {
  oversight: {
    org: { ico: "N", name: "Northwind", sub: "Board & oversight" },
    user: { initials: "DK", color: "var(--indigo-500)", name: "Dana Keller", role: "Board observer" },
    showTheme: true,
    groups: [
      {
        label: "Oversight",
        items: [
          { key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" },
          { key: "projects", label: "Projects", icon: "folder-kanban", href: "/", count: 6 },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments", count: 12 },
        ],
      },
    ],
  },
  admin: {
    org: { ico: "N", name: "Northwind", sub: "Admin · Settings" },
    user: { initials: "DK", color: "var(--indigo-500)", name: "Dana Keller", role: "Workspace admin" },
    showTheme: true,
    groups: [
      {
        label: "Admin",
        items: [
          { key: "people", label: "People", icon: "users-round", href: "/users" },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments" },
          { key: "roles", label: "Roles & access", icon: "shield-check", href: "/roles" },
          { key: "workspace", label: "Workspace", icon: "settings", href: "/settings/notifications" },
        ],
      },
      { label: "Org", items: [{ key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" }] },
    ],
  },
  manage: {
    org: { ico: "E", color: "var(--blue-600)", name: "Engineering", sub: "Department · Manager" },
    user: { initials: "JL", color: "var(--blue-600)", name: "Jordan Lee", role: "Eng. Manager" },
    showTheme: true,
    groups: [
      {
        label: "Manage",
        items: [
          { key: "overview", label: "Overview", icon: "gauge", href: "/departments/engineering/manage" },
          { key: "team", label: "My team", icon: "users", count: 5 }, // stub: no design
          { key: "tasks", label: "Tasks", icon: "list-checks", count: 17 }, // stub: no design
          { key: "handoffs", label: "Hand-offs", icon: "arrow-right-left", href: "/handoffs", count: 3 },
        ],
      },
      {
        label: "Org",
        items: [
          { key: "portfolio", label: "Portfolio", icon: "layout-dashboard", href: "/" },
          { key: "departments", label: "Departments", icon: "building-2", href: "/departments" },
        ],
      },
    ],
  },
};

/** Resolve which persona + active item from the current route. Most specific first. */
function resolveNav(pathname: string): { variant: Variant; activeKey: string } {
  if (pathname.includes("/manage")) return { variant: "manage", activeKey: "overview" };
  if (pathname.startsWith("/settings")) return { variant: "admin", activeKey: "workspace" };
  if (pathname.startsWith("/handoffs")) return { variant: "manage", activeKey: "handoffs" };
  if (pathname.startsWith("/users")) return { variant: "admin", activeKey: "people" };
  if (pathname.startsWith("/departments")) return { variant: "admin", activeKey: "departments" };
  if (pathname.startsWith("/projects")) return { variant: "oversight", activeKey: "projects" };
  return { variant: "oversight", activeKey: "portfolio" }; // "/"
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
  const { variant, activeKey } = resolveNav(pathname);
  const cfg = VARIANTS[variant];

  const [wsOpen, setWsOpen] = useState(false);
  const unread = useNotifications().data?.unreadCount ?? 0;
  const memberCount = useProfiles().data?.length ?? 0;

  // Close the workspace menu on any outside click (the trigger + menu stop propagation).
  useEffect(() => {
    if (!wsOpen) return;
    const close = () => setWsOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [wsOpen]);

  // Notifications nav item with a live unread badge, shown on every persona.
  const groups = cfg.groups.map((g, i) =>
    i === cfg.groups.length - 1
      ? {
          ...g,
          items: [
            ...g.items,
            {
              key: "notifications",
              label: "Notifications",
              icon: "bell",
              href: "/notifications",
              count: unread || undefined,
            } as NavItem,
          ],
        }
      : g
  );

  // Real signed-in user overrides the persona placeholder user block.
  const me = useMe().data?.profile ?? null;
  const user = me
    ? {
        initials: initials(me.full_name, me.email),
        color: me.avatar_color,
        name: me.full_name || me.email,
        role: ROLE_BLURB[me.org_role] ?? ORG_ROLE_LABEL[me.org_role] ?? "Member",
      }
    : cfg.user;

  async function signOut() {
    await getSupabaseBrowser().auth.signOut();
    router.push("/login");
    router.refresh();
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
        <span className="ico" style={cfg.org.color ? { background: cfg.org.color } : undefined}>
          {cfg.org.ico}
        </span>
        <span className="meta">
          <span className="o">{cfg.org.name}</span>
          <span className="p">{cfg.org.sub}</span>
        </span>
        <Icon name="chevrons-up-down" className="chev" size={14} />
      </div>
      <WorkspaceMenu
        open={wsOpen}
        onClose={() => setWsOpen(false)}
        orgName={cfg.org.name}
        orgSub={cfg.org.sub}
        memberCount={memberCount}
      />

      {groups.map((group) => (
        <div key={group.label}>
          <div className="sb-sec">{group.label}</div>
          <nav className="sb-nav">
            {group.items.map((item) => (
              <NavLink
                key={item.key}
                item={item}
                active={
                  item.key === "notifications"
                    ? pathname.startsWith("/notifications")
                    : item.key === activeKey
                }
              />
            ))}
          </nav>
        </div>
      ))}

      <div className="sb-foot">
        {cfg.showTheme && (
          <button
            className="side-link"
            onClick={toggle}
            style={{ border: 0, background: "transparent", width: "100%", textAlign: "left", cursor: "pointer" }}
          >
            <Icon name={theme === "dark" ? "sun" : "moon-star"} />
            Theme · <span>{theme === "dark" ? "Dark" : "Light"}</span>
          </button>
        )}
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
