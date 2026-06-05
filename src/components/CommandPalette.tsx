"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { openHandoffComposer } from "@/components/HandoffComposer";
import { useGlobalSearch, useMe, useProfiles } from "@/hooks/queries";
import { useStartOrCreateDm } from "@/hooks/mutations";
import { initials } from "@/lib/format";
import "@/styles/screens/command.css";

/* Global ⌘K command palette. Ported from the Orbit prototype
 * (scripts/orbit-command.js + styles/orbit-command.css). The result rows are now
 * backed by a live, RLS-scoped search RPC (search_everything) instead of the
 * prototype's static demo data — see docs/design-gaps/command-palette-live-search.md.
 * Quick actions stay client-side. The sub-line markup is modelled as structured
 * parts so the arrow-right icon renders through <Icon/>, keeping identical classes
 * (.hd/.ck/.arr) and DOM shape. */

/* ---------- sub-line parts (mirror the prototype's inline sub HTML) ---------- */
type SubPart =
  | { hd: "g" | "a" | "r" }
  | { ck: string }
  | { arr: true }
  | { text: string };

interface CmdItem {
  label: string;
  sub?: SubPart[];
  /** plain text used for substring matching of the sub-line */
  subText?: string;
  icon?: string;
  iconColor?: string;
  /** [initials, color] for People rows -> .avatar.cmd-av */
  av?: [string, string];
  /** trailing meta badge: [text, variant] */
  badge?: [string, "wait" | "done" | "rej"];
  /** a quick action to run */
  act?:
    | "new-project"
    | "new-task"
    | "new-handoff"
    | "portfolio"
    | "theme"
    | "message"
    | "huddle"
    | "schedule-meeting";
  /** a route to navigate to (live search results) */
  route?: string;
  /** target profile for a "message" action */
  profileId?: string;
}

interface CmdGroup {
  name: string;
  icon?: string;
  actions?: boolean;
  items: CmdItem[];
}

/* ---------- quick actions (client-side, always available) ---------- */
const ACTIONS: CmdGroup = {
  name: "Quick actions",
  actions: true,
  items: [
    { label: "New project", icon: "plus", act: "new-project" },
    { label: "New task", icon: "list-plus", act: "new-task" },
    { label: "New hand-off request", icon: "arrow-right-left", act: "new-handoff" },
    { label: "Start huddle", icon: "phone-call", act: "huddle" },
    { label: "Schedule meeting", icon: "calendar-plus", act: "schedule-meeting" },
    { label: "Go to Portfolio", icon: "layout-dashboard", act: "portfolio" },
    { label: "Toggle theme", icon: "moon-star", act: "theme" },
  ],
};

/* ---------- live-result kind -> group label / icon / route ---------- */
type SearchRow = { kind: string; id: string; ref: string; title: string; subtitle: string | null };
const KIND_META: Record<string, { name: string; icon: string; route: (r: SearchRow) => string }> = {
  project: { name: "Projects", icon: "folder-kanban", route: (r) => `/projects/${r.ref}` },
  task: { name: "Tasks", icon: "square-check-big", route: (r) => `/tasks/${r.ref}` },
  department: { name: "Departments", icon: "building-2", route: () => "/departments" },
  people: { name: "People", icon: "user", route: () => "/users" },
  handoff: { name: "Hand-offs", icon: "arrow-right-left", route: () => "/handoffs" },
};
const KIND_ORDER = ["project", "task", "department", "people", "handoff"];

/* ---------- helpers ---------- */
const matchText = (it: CmdItem) =>
  (it.label + " " + (it.subText ?? "") + " " + (it.av ? it.av[0] : "")).toLowerCase();

/** Substring match -> split label into pre / <mark> / post (mirrors highlight()). */
function highlight(text: string, q: string): React.ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function SubLine({ parts }: { parts: SubPart[] }) {
  return (
    <div className="cmd-sub">
      {parts.map((p, i) => {
        if ("hd" in p) return <span key={i} className={`hd ${p.hd}`}></span>;
        if ("ck" in p) return <span key={i} className="ck">{p.ck}</span>;
        if ("arr" in p)
          return (
            <span key={i} className="arr">
              <Icon name="arrow-right" />
            </span>
          );
        return <React.Fragment key={i}>{p.text}</React.Fragment>;
      })}
    </div>
  );
}

function Leading({ group, item }: { group: CmdGroup; item: CmdItem }) {
  if (item.av) {
    return (
      <span className="avatar cmd-av" style={{ ["--sz" as string]: "32px", background: item.av[1] }}>
        {item.av[0]}
      </span>
    );
  }
  const ic = item.icon || group.icon || "circle";
  return (
    <span className="cmd-ic">
      <Icon name={ic} style={item.iconColor ? { color: item.iconColor } : undefined} />
    </span>
  );
}

export default function CommandPalette() {
  const router = useRouter();
  const { toggle } = useTheme();
  const { data: profiles } = useProfiles();
  const { data: me } = useMe();
  const startDm = useStartOrCreateDm();

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const resultsRef = React.useRef<HTMLDivElement>(null);

  // Debounce the query before hitting the search RPC.
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 120);
    return () => clearTimeout(t);
  }, [query]);
  const { data: rows } = useGlobalSearch(debounced);

  const ql = query.trim().toLowerCase();

  // Live result groups (by kind), then the quick-actions group filtered by the query.
  const filteredGroups = React.useMemo(() => {
    const byKind = new Map<string, CmdItem[]>();
    for (const r of (rows ?? []) as SearchRow[]) {
      const meta = KIND_META[r.kind];
      if (!meta) continue;
      const item: CmdItem = {
        label: r.title,
        sub: r.subtitle ? [{ text: r.subtitle }] : undefined,
        subText: r.subtitle ?? "",
        icon: meta.icon,
        av: r.kind === "people" ? [initials(r.title, r.subtitle ?? ""), "var(--slate-500)"] : undefined,
        route: meta.route(r),
      };
      const list = byKind.get(r.kind) ?? [];
      list.push(item);
      byKind.set(r.kind, list);
    }
    const groups = KIND_ORDER.filter((k) => byKind.has(k)).map((k) => ({
      group: { name: KIND_META[k].name, icon: KIND_META[k].icon } as CmdGroup,
      matches: byKind.get(k)!,
    }));
    const canCreateProject =
      me?.profile?.org_role === "admin" || me?.profile?.org_role === "shareholder";
    const actionMatches = ACTIONS.items.filter(
      (it) =>
        (canCreateProject || it.act !== "new-project") &&
        (!ql || matchText(it).indexOf(ql) >= 0),
    );
    if (actionMatches.length) groups.push({ group: ACTIONS, matches: actionMatches });

    // "Message <person>" — start (or reuse) a 1:1 DM with anyone in the roster.
    const peopleItems: CmdItem[] = (profiles ?? []).map((p) => ({
      label: `Message ${p.full_name || p.email}`,
      act: "message",
      profileId: p.id,
      av: [initials(p.full_name, p.email), p.avatar_color],
    }));
    const peopleMatches = peopleItems.filter((it) => !ql || matchText(it).indexOf(ql) >= 0);
    if (peopleMatches.length) {
      groups.push({
        group: { name: "Message", icon: "messages-square", actions: true, items: [] },
        matches: peopleMatches,
      });
    }
    return groups;
  }, [rows, ql, profiles, me]);

  const flat = React.useMemo(() => filteredGroups.flatMap((g) => g.matches), [filteredGroups]);

  // Clamp the active row whenever the visible list changes.
  React.useEffect(() => {
    setActiveIndex((i) => (flat.length ? Math.min(i, flat.length - 1) : 0));
  }, [flat.length]);

  const openPalette = React.useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);
  const closePalette = React.useCallback(() => {
    setOpen(false);
    inputRef.current?.blur();
  }, []);

  // Focus the input shortly after opening (mirrors the prototype's setTimeout).
  React.useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [open]);

  // Run a selected row: a quick action, or navigate to its route.
  const runItem = React.useCallback(
    (item: CmdItem | undefined) => {
      if (!item) return;
      switch (item.act) {
        case "theme":
          toggle();
          return; // keep palette open
        case "new-project":
          router.push("/projects/new");
          closePalette();
          return;
        case "portfolio":
          router.push("/");
          closePalette();
          return;
        case "new-handoff":
          closePalette();
          openHandoffComposer();
          return;
        case "huddle":
          closePalette();
          window.dispatchEvent(new CustomEvent("orbit:start-meeting", { detail: {} }));
          return;
        case "schedule-meeting":
          closePalette();
          window.dispatchEvent(new CustomEvent("orbit:schedule-meeting", { detail: {} }));
          return;
        case "message":
          if (item.profileId) {
            closePalette();
            startDm
              .mutateAsync({ profileIds: [item.profileId] })
              .then((conversationId) => router.push(`/messages/${conversationId}`));
          }
          return;
        case "new-task":
          closePalette(); // no composer yet
          return;
        default:
          if (item.route) {
            router.push(item.route);
            closePalette();
            return;
          }
          closePalette();
      }
    },
    [toggle, router, closePalette, startDm],
  );

  const select = React.useCallback(() => runItem(flat[activeIndex]), [flat, activeIndex, runItem]);

  const move = React.useCallback(
    (delta: number) => {
      setActiveIndex((i) => {
        if (!flat.length) return 0;
        return (i + delta + flat.length) % flat.length;
      });
    },
    [flat.length],
  );

  // ⌘K toggle + (when open) Escape / arrows / Enter.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => {
          if (o) {
            inputRef.current?.blur();
            return false;
          }
          setQuery("");
          setActiveIndex(0);
          return true;
        });
        return;
      }
      if (!open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closePalette();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        move(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        move(-1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        select();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, move, select, closePalette]);

  // Open when the user clicks the topbar search anywhere in the app.
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(".topbar .search")) openPalette();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [openPalette]);

  // Open via an explicit event (e.g. the project shell's "Search this project").
  React.useEffect(() => {
    const onOpen = () => openPalette();
    window.addEventListener("orbit:open-command", onOpen);
    return () => window.removeEventListener("orbit:open-command", onOpen);
  }, [openPalette]);

  // Keep the active row scrolled into view.
  React.useEffect(() => {
    if (!open) return;
    const region = resultsRef.current;
    if (!region) return;
    const row = region.querySelector<HTMLElement>(`.cmd-row[data-i="${activeIndex}"]`);
    if (!row) return;
    const top = row.offsetTop;
    const bot = top + row.offsetHeight;
    if (top < region.scrollTop) region.scrollTop = top - 8;
    else if (bot > region.scrollTop + region.clientHeight)
      region.scrollTop = bot - region.clientHeight + 8;
  }, [activeIndex, open, query]);

  const count = flat.length ? `${flat.length} ${flat.length === 1 ? "result" : "results"}` : "no results";

  // Stable flat index per row so mousemove/click/active map onto the same list.
  let flatIndex = -1;

  return (
    <div
      className={`cmd-scrim${open ? " open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closePalette();
      }}
    >
      <div className="cmd" role="combobox" aria-expanded={open} aria-haspopup="listbox">
        <div className="cmd-search">
          <span className="lead">
            <Icon name="search" />
          </span>
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search projects, tasks, departments, people…"
            aria-label="Search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
          />
          <span className="esc">esc</span>
        </div>

        <div className="cmd-results" ref={resultsRef} role="listbox">
          {flat.length === 0 ? (
            <div className="cmd-empty">
              <div className="cmd-empty-art">
                <Icon name="search-x" />
              </div>
              <div className="cmd-empty-t">
                No results for &quot;<b>{query.trim()}</b>&quot;
              </div>
              <div className="cmd-empty-s">
                Try a project key, person, department, or hand-off — or start a quick action.
              </div>
            </div>
          ) : (
            filteredGroups.map(({ group, matches }) => (
              <div key={group.name} className={`cmd-group${group.actions ? " actions" : ""}`}>
                <div className="cmd-group-label">
                  {group.name}
                  <span className="cmd-count">{matches.length}</span>
                </div>
                {matches.map((it) => {
                  flatIndex += 1;
                  const idx = flatIndex;
                  return (
                    <div
                      key={idx}
                      className={`cmd-row${idx === activeIndex ? " active" : ""}`}
                      data-i={idx}
                      role="option"
                      aria-selected={idx === activeIndex}
                      onMouseMove={() => {
                        if (idx !== activeIndex) setActiveIndex(idx);
                      }}
                      onClick={() => {
                        setActiveIndex(idx);
                        runItem(flat[idx]);
                      }}
                    >
                      <Leading group={group} item={it} />
                      <div className="cmd-main">
                        <div className="cmd-label">{highlight(it.label, query.trim())}</div>
                        {it.sub ? <SubLine parts={it.sub} /> : null}
                      </div>
                      <div className="cmd-meta">
                        {it.badge ? (
                          <span className={`cmd-badge ${it.badge[1]}`}>{it.badge[0]}</span>
                        ) : null}
                        <span className="cmd-enter">↵</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="cmd-foot">
          <div className="cmd-legend">
            <span>
              <span className="kbd">↑</span>
              <span className="kbd">↓</span> Navigate
            </span>
            <span>
              <span className="kbd">↵</span> Select
            </span>
            <span>
              <span className="kbd">esc</span> Close
            </span>
          </div>
          <div className="cmd-foot-right">
            <span className="cmd-result-count">{count}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
