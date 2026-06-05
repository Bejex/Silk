"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import "@/styles/screens/ds.css";

/* Reusable Orbit mark (ported from the prototype <template id="orbit-mark">). */
function OrbitMark({ className = "mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
      <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
      <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
    </svg>
  );
}

/* Doc-nav section links (data-target + label), grouped as in the prototype. */
const FOUNDATIONS = [
  ["overview", "Overview"],
  ["color", "Color"],
  ["type", "Typography"],
  ["space", "Spacing & Radii"],
  ["elevation", "Elevation"],
] as const;
const COMPONENTS = [
  ["appshell", "App Shell"],
  ["buttons", "Buttons"],
  ["avatars", "Avatars"],
  ["badges", "Status & Gates"],
  ["health", "Health & Priority"],
  ["chips", "Dept & Labels"],
  ["taskcard", "Task Card"],
  ["assignee", "Assignee Picker"],
  ["checklist", "Checklist"],
  ["progress", "Progress"],
  ["workload", "Workload"],
  ["activity", "Activity"],
  ["flow", "Cross-functional Flow"],
  ["slideover", "Slide-over"],
  ["inbox", "Inbox"],
  ["empty", "Empty State"],
] as const;
const ALL_TARGETS = [...FOUNDATIONS, ...COMPONENTS].map(([id]) => id);

/* Assignee picker options (mock data shapes from orbit.js). */
const ASSIGNEES = [
  { nm: "Dana K.", role: "Marketing", initials: "DK", bg: "var(--indigo-500)" },
  { nm: "Mira R.", role: "Design", initials: "MR", bg: "var(--green-600)" },
  { nm: "Jonah L.", role: "Engineering", initials: "JL", bg: "var(--blue-600)" },
  { nm: "Sam P.", role: "Legal", initials: "SP", bg: "var(--red-600)" },
];

/* Checklist items (mock data from orbit.js). */
const CHECKLIST = [
  { lab: "Draft hero headline", initials: "DK", bg: "var(--indigo-500)", done: true },
  { lab: "Pick CTA color from system", initials: "MR", bg: "var(--green-600)", done: true },
  { lab: "Wire CTA to sign-up flow", initials: "JL", bg: "var(--blue-600)", done: false },
  { lab: "Legal sign-off on claims", initials: "SP", bg: "var(--red-600)", done: false },
];

export default function DesignSystemPage() {
  const { theme, toggle } = useTheme();

  /* ---------- scroll-spy nav highlight ---------- */
  const [activeSection, setActiveSection] = useState<string>("overview");
  useEffect(() => {
    const sections = ALL_TARGETS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) setActiveSection(en.target.id);
        });
      },
      { rootMargin: "-10% 0px -78% 0px", threshold: 0 }
    );
    sections.forEach((s) => spy.observe(s));
    return () => spy.disconnect();
  }, []);

  function scrollToSection(id: string) {
    const sec = document.getElementById(id);
    if (sec) window.scrollTo({ top: sec.offsetTop - 16, behavior: "smooth" });
  }

  /* ---------- assignee dropdown ---------- */
  const [ddOpen, setDdOpen] = useState(false);
  const [ddSelected, setDdSelected] = useState(0);
  const ddRef = useRef<HTMLDivElement | null>(null);
  const ddSearchRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setDdOpen(false);
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);
  useEffect(() => {
    if (ddOpen) {
      const t = setTimeout(() => ddSearchRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [ddOpen]);
  const selectedAssignee = ASSIGNEES[ddSelected];

  /* ---------- checklist ---------- */
  const [checks, setChecks] = useState<boolean[]>(CHECKLIST.map((c) => c.done));
  const doneCount = checks.filter(Boolean).length;
  const clPct = checks.length ? (doneCount / checks.length) * 100 : 0;

  /* ---------- slide-over ---------- */
  const [soOpen, setSoOpen] = useState(false);

  /* ---------- progress ring init ---------- */
  const ringRef = useRef<SVGCircleElement | null>(null);
  useEffect(() => {
    const circle = ringRef.current;
    if (!circle) return;
    const pct = 72;
    const radius = circle.r.baseVal.value;
    const c = 2 * Math.PI * radius;
    circle.style.strokeDasharray = `${c}`;
    circle.style.strokeDashoffset = `${c * (1 - pct / 100)}`;
  }, []);

  return (
    <div className="scr-ds doc">
      {/* ======================= DOC NAV ======================= */}
      <aside className="doc-nav">
        <div className="doc-brand">
          <OrbitMark />
          <div>
            <div className="name">Orbit</div>
            <div className="sub">Design System</div>
          </div>
        </div>

        <div className="nav-group-label">Foundations</div>
        {FOUNDATIONS.map(([id, label]) => (
          <a
            key={id}
            className={`nav-link${activeSection === id ? " active" : ""}`}
            data-target={id}
            onClick={() => scrollToSection(id)}
          >
            {label}
          </a>
        ))}

        <div className="nav-group-label">Components</div>
        {COMPONENTS.map(([id, label]) => (
          <a
            key={id}
            className={`nav-link${activeSection === id ? " active" : ""}`}
            data-target={id}
            onClick={() => scrollToSection(id)}
          >
            {label}
          </a>
        ))}

        <div className="doc-nav-foot">
          <button
            className="btn btn-ghost"
            onClick={toggle}
            style={{ width: "100%", justifyContent: "flex-start" }}
          >
            <Icon name="moon-star" />
            <span>
              Theme · <span>{theme === "dark" ? "Dark" : "Light"}</span>
            </span>
          </button>
        </div>
      </aside>

      {/* ======================= MAIN ======================= */}
      <main className="doc-main">
        <header className="doc-head">
          <div className="doc-eyebrow">On-premise · Organization-aware</div>
          <h1 className="doc-title">Orbit Design System</h1>
          <p className="doc-lede">
            A component library built for speed and clarity. Everyday task delegation should feel instant;
            cross-functional work — hand-offs, departments, approval gates — should feel obvious. Calm surfaces,
            one deep-indigo accent, status you can read at a glance.
          </p>
          <div className="stage-row" style={{ marginTop: 22 }}>
            <span className="badge prog">
              <span className="d"></span>v1.0
            </span>
            <span className="dept">
              <span className="sw" style={{ background: "var(--indigo-500)" }}></span>Inter · Slate · Indigo
            </span>
            <span className="muted" style={{ fontSize: "var(--t-xs)" }}>
              Light primary · Dark variant included
            </span>
          </div>
        </header>

        <div className="doc-body">
          {/* ============ OVERVIEW ============ */}
          <section className="block" id="overview">
            <div className="block-head">
              <div className="block-kicker">Foundations</div>
              <h2 className="block-title">Principles</h2>
              <p className="block-desc">Three commitments shape every decision in Orbit.</p>
            </div>
            <div className="grid3">
              <div className="spec">
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <Icon name="zap" style={{ color: "var(--accent-text)" }} size={22} />
                  <div className="spec-name">Speed</div>
                  <p className="block-desc" style={{ margin: 0 }}>
                    Delegate a task in two clicks. No required fields, no ceremony. The opposite of heavyweight trackers.
                  </p>
                </div>
              </div>
              <div className="spec">
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <Icon name="minimize-2" style={{ color: "var(--accent-text)" }} size={22} />
                  <div className="spec-name">Simplicity</div>
                  <p className="block-desc" style={{ margin: 0 }}>
                    Generous whitespace, strong hierarchy, one accent. Every element earns its place.
                  </p>
                </div>
              </div>
              <div className="spec">
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <Icon name="git-branch" style={{ color: "var(--accent-text)" }} size={22} />
                  <div className="spec-name">Cross-functional clarity</div>
                  <p className="block-desc" style={{ margin: 0 }}>
                    Departments, hand-offs and approval gates are first-class. The flow is always legible.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ============ COLOR ============ */}
          <section className="block" id="color">
            <div className="block-head">
              <div className="block-kicker">Foundations</div>
              <h2 className="block-title">Color</h2>
              <p className="block-desc">
                A cool slate neutral base, one restrained deep-indigo accent, and a fixed status vocabulary. Status hues
                are semantic — they mean the same thing on a badge, a health dot, a gate, or a flow edge.
              </p>
            </div>

            <div className="spec">
              <div className="spec-head">
                <div className="spec-name">Accent — Deep Indigo</div>
                <div className="spec-note">Primary actions, active nav, focus rings, key links. Used sparingly.</div>
              </div>
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="ramp" style={{ width: "100%" }}>
                  <div style={{ background: "var(--indigo-50)" }}><span className="lab" style={{ color: "var(--indigo-900)" }}>50</span></div>
                  <div style={{ background: "var(--indigo-100)" }}><span className="lab" style={{ color: "var(--indigo-900)" }}>100</span></div>
                  <div style={{ background: "var(--indigo-200)" }}><span className="lab" style={{ color: "var(--indigo-900)" }}>200</span></div>
                  <div style={{ background: "var(--indigo-300)" }}><span className="lab" style={{ color: "var(--indigo-900)" }}>300</span></div>
                  <div style={{ background: "var(--indigo-400)" }}><span className="lab" style={{ color: "#fff" }}>400</span></div>
                  <div style={{ background: "var(--indigo-500)" }}><span className="lab" style={{ color: "#fff" }}>500</span></div>
                  <div style={{ background: "var(--indigo-600)" }}><span className="lab" style={{ color: "#fff" }}>600</span></div>
                  <div style={{ background: "var(--indigo-700)" }}><span className="lab" style={{ color: "#fff" }}>700 ◆</span></div>
                  <div style={{ background: "var(--indigo-800)" }}><span className="lab" style={{ color: "#fff" }}>800</span></div>
                  <div style={{ background: "var(--indigo-900)" }}><span className="lab" style={{ color: "#fff" }}>900</span></div>
                </div>
              </div>
            </div>

            <div className="spec">
              <div className="spec-head">
                <div className="spec-name">Neutrals — Slate</div>
                <div className="spec-note">Backgrounds, text, borders. Cool tint pairs with indigo.</div>
              </div>
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="ramp" style={{ width: "100%" }}>
                  <div style={{ background: "var(--slate-50)" }}><span className="lab" style={{ color: "var(--slate-900)" }}>50</span></div>
                  <div style={{ background: "var(--slate-100)" }}><span className="lab" style={{ color: "var(--slate-900)" }}>100</span></div>
                  <div style={{ background: "var(--slate-200)" }}><span className="lab" style={{ color: "var(--slate-900)" }}>200</span></div>
                  <div style={{ background: "var(--slate-300)" }}><span className="lab" style={{ color: "var(--slate-900)" }}>300</span></div>
                  <div style={{ background: "var(--slate-400)" }}><span className="lab" style={{ color: "#fff" }}>400</span></div>
                  <div style={{ background: "var(--slate-500)" }}><span className="lab" style={{ color: "#fff" }}>500</span></div>
                  <div style={{ background: "var(--slate-600)" }}><span className="lab" style={{ color: "#fff" }}>600</span></div>
                  <div style={{ background: "var(--slate-700)" }}><span className="lab" style={{ color: "#fff" }}>700</span></div>
                  <div style={{ background: "var(--slate-800)" }}><span className="lab" style={{ color: "#fff" }}>800</span></div>
                  <div style={{ background: "var(--slate-900)" }}><span className="lab" style={{ color: "#fff" }}>900</span></div>
                  <div style={{ background: "var(--slate-950)" }}><span className="lab" style={{ color: "#fff" }}>950</span></div>
                </div>
              </div>
            </div>

            <div className="spec">
              <div className="spec-head">
                <div className="spec-name">Status</div>
                <div className="spec-note">done · in progress · waiting · blocked · rejected / at-risk</div>
              </div>
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="swatch-grid" style={{ width: "100%" }}>
                  <div className="swatch"><div className="chip" style={{ background: "var(--green-500)" }}></div><div className="meta"><div className="nm">Done</div><div className="hx">green · #22c55e</div></div></div>
                  <div className="swatch"><div className="chip" style={{ background: "var(--blue-500)" }}></div><div className="meta"><div className="nm">In progress</div><div className="hx">blue · #3b82f6</div></div></div>
                  <div className="swatch"><div className="chip" style={{ background: "var(--amber-500)" }}></div><div className="meta"><div className="nm">Waiting</div><div className="hx">amber · #f59e0b</div></div></div>
                  <div className="swatch"><div className="chip" style={{ background: "var(--slate-400)" }}></div><div className="meta"><div className="nm">Blocked</div><div className="hx">gray · #94a1b2</div></div></div>
                  <div className="swatch"><div className="chip" style={{ background: "var(--red-500)" }}></div><div className="meta"><div className="nm">Rejected</div><div className="hx">red · #ef4444</div></div></div>
                </div>
              </div>
            </div>

            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Light surfaces</div></div>
                <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <div className="swatch-grid" style={{ width: "100%" }}>
                    <div className="swatch"><div className="chip" style={{ background: "var(--canvas)", borderBottom: "1px solid var(--border)" }}></div><div className="meta"><div className="nm">Canvas</div></div></div>
                    <div className="swatch"><div className="chip" style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}></div><div className="meta"><div className="nm">Surface</div></div></div>
                    <div className="swatch"><div className="chip" style={{ background: "var(--surface-sunken)" }}></div><div className="meta"><div className="nm">Sunken</div></div></div>
                    <div className="swatch"><div className="chip" style={{ background: "var(--border)" }}></div><div className="meta"><div className="nm">Border</div></div></div>
                  </div>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Priority &amp; health</div></div>
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <div className="stage-row">
                    <span className="pri-label"><span className="pri low"></span>Low</span>
                    <span className="pri-label"><span className="pri med"></span>Medium</span>
                    <span className="pri-label"><span className="pri high"></span>High</span>
                    <span className="pri-label"><span className="pri urgent"></span>Urgent</span>
                  </div>
                  <div className="divider"></div>
                  <div className="stage-row">
                    <span className="health g"><span className="dot"></span><span className="txt">On track</span></span>
                    <span className="health a"><span className="dot"></span><span className="txt">At risk</span></span>
                    <span className="health r"><span className="dot"></span><span className="txt">Off track</span></span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ TYPOGRAPHY ============ */}
          <section className="block" id="type">
            <div className="block-head">
              <div className="block-kicker">Foundations</div>
              <h2 className="block-title">Typography</h2>
              <p className="block-desc">
                Inter throughout, 14px base. Tight tracking on headings, dense but breathable line-height. Hierarchy
                carries the layout — there are no decorative type treatments.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none", padding: "8px 24px" }}>
                <div className="type-spec"><div className="tk">Display · 28 / 700</div><div className="sample" style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em" }}>Ship the launch plan</div></div>
                <div className="type-spec"><div className="tk">H1 · 21 / 700</div><div className="sample" style={{ fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em" }}>Cross-functional clarity</div></div>
                <div className="type-spec"><div className="tk">H2 · 17 / 700</div><div className="sample" style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em" }}>Marketing hand-off</div></div>
                <div className="type-spec"><div className="tk">H3 · 15 / 600</div><div className="sample" style={{ fontSize: 15, fontWeight: 600 }}>Approval required from Legal</div></div>
                <div className="type-spec"><div className="tk">Body · 14 / 400</div><div className="sample" style={{ fontSize: 14 }}>Assign work, set a gate, and let the next department pick it up automatically.</div></div>
                <div className="type-spec"><div className="tk">Small · 13 / 400</div><div className="sample" style={{ fontSize: 13, color: "var(--fg-secondary)" }}>Updated 4 minutes ago by Dana K.</div></div>
                <div className="type-spec"><div className="tk">Caption · 12 / 500</div><div className="sample" style={{ fontSize: 12, fontWeight: 500, color: "var(--fg-muted)" }}>3 of 5 subtasks complete</div></div>
                <div className="type-spec"><div className="tk">Eyebrow · 11 / 600</div><div className="sample" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--fg-soft)" }}>Engineering · Sprint 24</div></div>
              </div>
            </div>
          </section>

          {/* ============ SPACING & RADII ============ */}
          <section className="block" id="space">
            <div className="block-head">
              <div className="block-kicker">Foundations</div>
              <h2 className="block-title">Spacing &amp; Radii</h2>
              <p className="block-desc">A 4px base step. Controls and cards round at 8px, chips at 6px, pills go full.</p>
            </div>
            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Spacing scale</div><div className="spec-note">4px step</div></div>
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none", padding: "20px 24px" }}>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 4, background: "var(--accent)" }}></div><div className="nm">space-1</div><div className="val">4px</div></div>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 8, background: "var(--accent)" }}></div><div className="nm">space-2</div><div className="val">8px</div></div>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 12, background: "var(--accent)" }}></div><div className="nm">space-3</div><div className="val">12px</div></div>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 16, background: "var(--accent)" }}></div><div className="nm">space-4</div><div className="val">16px</div></div>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 24, background: "var(--accent)" }}></div><div className="nm">space-6</div><div className="val">24px</div></div>
                  <div className="token-row"><div className="demo" style={{ height: 12, width: 32, background: "var(--accent)" }}></div><div className="nm">space-8</div><div className="val">32px</div></div>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Corner radii</div></div>
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none", padding: "20px 24px" }}>
                  <div className="token-row"><div className="demo" style={{ width: 40, height: 28, background: "var(--accent-tint)", border: "1px solid var(--accent-tint-bd)", borderRadius: 6 }}></div><div className="nm">Chip · sm</div><div className="val">6px</div></div>
                  <div className="token-row"><div className="demo" style={{ width: 40, height: 28, background: "var(--accent-tint)", border: "1px solid var(--accent-tint-bd)", borderRadius: 8 }}></div><div className="nm">Control / card</div><div className="val">8px</div></div>
                  <div className="token-row"><div className="demo" style={{ width: 40, height: 28, background: "var(--accent-tint)", border: "1px solid var(--accent-tint-bd)", borderRadius: 12 }}></div><div className="nm">Panel · lg</div><div className="val">12px</div></div>
                  <div className="token-row"><div className="demo" style={{ width: 40, height: 28, background: "var(--accent-tint)", border: "1px solid var(--accent-tint-bd)", borderRadius: 999 }}></div><div className="nm">Pill · full</div><div className="val">999px</div></div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ ELEVATION ============ */}
          <section className="block" id="elevation">
            <div className="block-head">
              <div className="block-kicker">Foundations</div>
              <h2 className="block-title">Elevation</h2>
              <p className="block-desc">
                Surfaces sit flat with a hairline border. Shadow appears only on things that float — dropdowns,
                slide-overs, modals. No ambient shadows on static cards.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ gap: 36, padding: 40 }}>
                <div className="stage-col" style={{ alignItems: "center" }}>
                  <div style={{ width: 120, height: 72, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--r)" }}></div>
                  <div className="muted" style={{ fontSize: "var(--t-xs)" }}>Flat · border only</div>
                </div>
                <div className="stage-col" style={{ alignItems: "center" }}>
                  <div style={{ width: 120, height: 72, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--r)", boxShadow: "var(--sh-pop)" }}></div>
                  <div className="muted" style={{ fontSize: "var(--t-xs)" }}>Pop · dropdowns</div>
                </div>
                <div className="stage-col" style={{ alignItems: "center" }}>
                  <div style={{ width: 120, height: 72, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--r)", boxShadow: "var(--sh-overlay)" }}></div>
                  <div className="muted" style={{ fontSize: "var(--t-xs)" }}>Overlay · slide-over</div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ APP SHELL ============ */}
          <section className="block" id="appshell">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">App Shell</h2>
              <p className="block-desc">
                Left sidebar with an organization / workspace switcher and department-aware navigation; a quiet top bar
                with breadcrumbs, search, and quick actions.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ padding: 24, backgroundImage: "none" }}>
                <div className="appframe">
                  <div className="app">
                    {/* sidebar */}
                    <nav className="app-side">
                      <div className="brand">
                        <OrbitMark />
                        <span className="nm">Orbit</span>
                      </div>
                      <div className="ws">
                        <span className="ico">N</span>
                        <span className="meta"><span className="o">Northwind</span><span className="p">Product org</span></span>
                        <Icon name="chevrons-up-down" className="chev" size={14} />
                      </div>
                      <div className="side-link active"><Icon name="inbox" />Inbox<span className="badge-n">4</span></div>
                      <div className="side-link"><Icon name="circle-check-big" />My Tasks<span className="count">12</span></div>
                      <div className="side-link"><Icon name="git-branch" />Flows</div>
                      <div className="side-sec">Departments</div>
                      <div className="side-link"><Icon name="palette" />Design</div>
                      <div className="side-link"><Icon name="code-xml" />Engineering</div>
                      <div className="side-link"><Icon name="megaphone" />Marketing</div>
                      <div className="side-link"><Icon name="scale" />Legal</div>
                    </nav>
                    {/* main */}
                    <div className="app-main">
                      <div className="app-top">
                        <div className="crumbs">
                          <span className="c">Flows</span><span className="sep">/</span>
                          <span className="c">Q3 Launch</span><span className="sep">/</span>
                          <span className="c cur">Landing page</span>
                        </div>
                        <div className="app-search"><Icon name="search" size={15} />Search<span className="k">⌘K</span></div>
                        <div className="right">
                          <button className="icon-btn"><Icon name="bell" /></button>
                          <button className="btn btn-primary sm"><Icon name="plus" />New task</button>
                          <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>DK</span>
                        </div>
                      </div>
                      <div className="app-content">
                        <div className="ph-title">Landing page</div>
                        <div className="ph-sub">Marketing → Design → Engineering · 3 open tasks · 1 gate pending</div>
                        <div className="stage-row" style={{ marginTop: 18 }}>
                          <span className="badge prog"><span className="d"></span>In progress</span>
                          <span className="gate pending"><Icon name="clock" />Legal review pending</span>
                          <span className="health a"><span className="dot"></span><span className="txt">At risk</span></span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ BUTTONS ============ */}
          <section className="block" id="buttons">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Buttons</h2>
              <p className="block-desc">One primary indigo action per view. Secondary is a bordered neutral; ghost recedes into the surface.</p>
            </div>
            <div className="spec">
              <div className="spec-head"><div className="spec-name">Variants</div><div className="spec-note">primary · secondary · ghost · danger</div></div>
              <div className="spec-stage center">
                <button className="btn btn-primary"><Icon name="plus" />New task</button>
                <button className="btn btn-secondary">Assign</button>
                <button className="btn btn-ghost">Cancel</button>
                <button className="btn btn-danger"><Icon name="x" />Reject</button>
                <button className="btn btn-primary" disabled>Disabled</button>
              </div>
            </div>
            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Sizes</div></div>
                <div className="spec-stage center">
                  <button className="btn btn-primary sm">Small</button>
                  <button className="btn btn-primary">Medium</button>
                  <button className="btn btn-primary lg">Large</button>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Icon &amp; combinations</div></div>
                <div className="spec-stage center">
                  <button className="btn btn-secondary icon"><Icon name="ellipsis" /></button>
                  <button className="btn btn-secondary"><Icon name="filter" />Filter</button>
                  <button className="btn btn-primary">Approve<Icon name="arrow-right" /></button>
                </div>
              </div>
            </div>
          </section>

          {/* ============ AVATARS ============ */}
          <section className="block" id="avatars">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Avatars</h2>
              <p className="block-desc">Initials on a flat color, derived from the person. Stacks collapse with a +N overflow.</p>
            </div>
            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Sizes</div></div>
                <div className="spec-stage center">
                  <span className="avatar xs" style={{ background: "var(--indigo-500)" }}>DK</span>
                  <span className="avatar sm" style={{ background: "var(--green-600)" }}>MR</span>
                  <span className="avatar" style={{ background: "var(--amber-600)" }}>JL</span>
                  <span className="avatar lg" style={{ background: "var(--red-600)" }}>SP</span>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Stack</div><div className="spec-note">assignees on a task or gate</div></div>
                <div className="spec-stage center">
                  <div className="avatar-stack">
                    <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>DK</span>
                    <span className="avatar sm" style={{ background: "var(--green-600)" }}>MR</span>
                    <span className="avatar sm" style={{ background: "var(--amber-600)" }}>JL</span>
                    <span className="avatar sm more">+3</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ STATUS & GATES ============ */}
          <section className="block" id="badges">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Status &amp; Gate Badges</h2>
              <p className="block-desc">
                Status badges are pills with a leading dot. Gate badges are squarer and carry an icon — they mark an
                approval checkpoint between departments.
              </p>
            </div>
            <div className="spec">
              <div className="spec-head"><div className="spec-name">Status badge</div></div>
              <div className="spec-stage center">
                <span className="badge done"><span className="d"></span>Done</span>
                <span className="badge prog"><span className="d"></span>In progress</span>
                <span className="badge wait"><span className="d"></span>Waiting</span>
                <span className="badge block"><span className="d"></span>Blocked</span>
                <span className="badge rej"><span className="d"></span>Rejected</span>
              </div>
            </div>
            <div className="spec">
              <div className="spec-head"><div className="spec-name">Gate / approval badge</div><div className="spec-note">approved · pending · locked · rejected</div></div>
              <div className="spec-stage center">
                <span className="gate approved"><Icon name="circle-check-big" />Approved</span>
                <span className="gate pending"><Icon name="clock" />Pending review</span>
                <span className="gate locked"><Icon name="lock" />Locked</span>
                <span className="gate rejected"><Icon name="circle-x" />Changes requested</span>
              </div>
            </div>
          </section>

          {/* ============ HEALTH & PRIORITY ============ */}
          <section className="block" id="health">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Health Dot &amp; Priority Dot</h2>
              <p className="block-desc">
                A RAG health dot reads at a glance with a soft halo. Priority is a single solid dot, no label required in
                dense lists.
              </p>
            </div>
            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Health (RAG)</div></div>
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <span className="health g"><span className="dot"></span><span className="txt">On track</span></span>
                  <span className="health a"><span className="dot"></span><span className="txt">At risk</span></span>
                  <span className="health r"><span className="dot"></span><span className="txt">Off track</span></span>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Priority</div></div>
                <div className="spec-stage col" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                  <span className="pri-label"><span className="pri low"></span>Low</span>
                  <span className="pri-label"><span className="pri med"></span>Medium</span>
                  <span className="pri-label"><span className="pri high"></span>High</span>
                  <span className="pri-label"><span className="pri urgent"></span>Urgent</span>
                </div>
              </div>
            </div>
          </section>

          {/* ============ DEPT & LABELS ============ */}
          <section className="block" id="chips">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Department &amp; Label Chips</h2>
              <p className="block-desc">
                Department chips carry a fixed color swatch so a team is recognizable everywhere. Labels are lightweight,
                removable pills for free-form tagging.
              </p>
            </div>
            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Department chip</div></div>
                <div className="spec-stage center">
                  <span className="dept"><span className="sw" style={{ background: "var(--indigo-500)" }}></span>Design</span>
                  <span className="dept"><span className="sw" style={{ background: "var(--blue-500)" }}></span>Engineering</span>
                  <span className="dept"><span className="sw" style={{ background: "var(--amber-500)" }}></span>Marketing</span>
                  <span className="dept"><span className="sw" style={{ background: "var(--green-600)" }}></span>Sales</span>
                  <span className="dept"><span className="sw" style={{ background: "var(--red-500)" }}></span>Legal</span>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Label chip</div></div>
                <div className="spec-stage center">
                  <span className="label"><span className="d" style={{ background: "var(--indigo-500)" }}></span>launch<span className="x"><Icon name="x" size={11} /></span></span>
                  <span className="label"><span className="d" style={{ background: "var(--green-600)" }}></span>q3-goal<span className="x"><Icon name="x" size={11} /></span></span>
                  <span className="label"><span className="d" style={{ background: "var(--red-500)" }}></span>blocker<span className="x"><Icon name="x" size={11} /></span></span>
                </div>
              </div>
            </div>
          </section>

          {/* ============ TASK CARD ============ */}
          <section className="block" id="taskcard">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Task Card</h2>
              <p className="block-desc">
                The workhorse. Key, title, status, department, priority dot, assignee, and a hint of progress —
                everything you need to triage at a glance, nothing you don&apos;t.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage">
                <div className="task">
                  <div className="top">
                    <span className="pri high" title="High priority"></span>
                    <span className="key">ORB-184</span>
                    <span className="spacer"></span>
                    <span className="badge prog"><span className="d"></span>In progress</span>
                  </div>
                  <div className="ttl">Finalize hero copy and CTA for the launch landing page</div>
                  <div className="meta">
                    <span className="dept"><span className="sw" style={{ background: "var(--amber-500)" }}></span>Marketing</span>
                    <span className="label"><span className="d" style={{ background: "var(--indigo-500)" }}></span>launch</span>
                  </div>
                  <div className="divider"></div>
                  <div className="foot">
                    <span className="avatar xs" style={{ background: "var(--indigo-500)" }}>DK</span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Dana K.</span>
                    <span className="spacer"></span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)", display: "inline-flex", alignItems: "center", gap: 4 }}><Icon name="square-check-big" size={13} />3/5</span>
                  </div>
                </div>

                <div className="task">
                  <div className="top">
                    <span className="pri urgent" title="Urgent"></span>
                    <span className="key">ORB-191</span>
                    <span className="spacer"></span>
                    <span className="badge wait"><span className="d"></span>Waiting</span>
                  </div>
                  <div className="ttl">Security review sign-off before deploy</div>
                  <div className="meta">
                    <span className="dept"><span className="sw" style={{ background: "var(--red-500)" }}></span>Legal</span>
                    <span className="gate pending"><Icon name="clock" />Gate</span>
                  </div>
                  <div className="divider"></div>
                  <div className="foot">
                    <span className="avatar xs" style={{ background: "var(--red-600)" }}>SP</span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Sam P.</span>
                    <span className="spacer"></span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Due today</span>
                  </div>
                </div>

                <div className="task">
                  <div className="top">
                    <span className="pri low" title="Low priority"></span>
                    <span className="key">ORB-160</span>
                    <span className="spacer"></span>
                    <span className="badge done"><span className="d"></span>Done</span>
                  </div>
                  <div className="ttl">Export final illustration set to the asset library</div>
                  <div className="meta">
                    <span className="dept"><span className="sw" style={{ background: "var(--indigo-500)" }}></span>Design</span>
                  </div>
                  <div className="divider"></div>
                  <div className="foot">
                    <span className="avatar xs" style={{ background: "var(--green-600)" }}>MR</span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Mira R.</span>
                    <span className="spacer"></span>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Yesterday</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ ASSIGNEE PICKER ============ */}
          <section className="block" id="assignee">
            <div className="block-head">
              <div className="block-kicker">Components · interactive</div>
              <h2 className="block-title">Assignee Picker</h2>
              <p className="block-desc">Click to open. Search, then pick — the trigger updates instantly. Hand-off is one click.</p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ minHeight: 300, alignItems: "flex-start" }}>
                <div className={`dd${ddOpen ? " open" : ""}`} ref={ddRef}>
                  <button
                    className="dd-trigger"
                    onClick={() => setDdOpen((o) => !o)}
                  >
                    <span className="avatar sm" style={{ background: selectedAssignee.bg }}>{selectedAssignee.initials}</span>
                    <span className="dd-name">{selectedAssignee.nm}</span>
                    <Icon name="chevron-down" className="chev" size={15} />
                  </button>
                  <div className="dd-menu">
                    <div className="dd-search"><Icon name="search" size={14} /><input ref={ddSearchRef} placeholder="Assign to…" /></div>
                    {ASSIGNEES.map((a, i) => (
                      <div
                        key={a.initials}
                        className={`dd-opt${i === ddSelected ? " sel" : ""}`}
                        onClick={() => {
                          setDdSelected(i);
                          setDdOpen(false);
                        }}
                      >
                        <span className="avatar sm" style={{ background: a.bg }}>{a.initials}</span>
                        <span className="who"><span className="nm">{a.nm}</span><span className="role">{a.role}</span></span>
                        <Icon name="check" className="check" size={15} />
                      </div>
                    ))}
                  </div>
                </div>
                <span className="muted" style={{ fontSize: "var(--t-xs)", alignSelf: "center" }}>← Click the picker</span>
              </div>
            </div>
          </section>

          {/* ============ CHECKLIST ============ */}
          <section className="block" id="checklist">
            <div className="block-head">
              <div className="block-kicker">Components · interactive</div>
              <h2 className="block-title">Checklist</h2>
              <p className="block-desc">Subtasks with optional owners. Toggle items — the progress bar above updates live.</p>
            </div>
            <div className="spec">
              <div className="spec-stage col">
                <div className="stage-row" style={{ width: 320, justifyContent: "space-between" }}>
                  <span className="muted" style={{ fontSize: "var(--t-xs)", fontWeight: "var(--w-medium)" }}>
                    <span>{doneCount} of {checks.length}</span> complete
                  </span>
                  <div className="pbar" style={{ width: 120 }}>
                    <div className="track"><div className="fill green" style={{ width: `${clPct}%` }}></div></div>
                  </div>
                </div>
                <div className="checklist">
                  {CHECKLIST.map((c, i) => (
                    <div
                      key={c.lab}
                      className={`check-item${checks[i] ? " done" : ""}`}
                      onClick={() => setChecks((prev) => prev.map((v, j) => (j === i ? !v : v)))}
                    >
                      <span className="check-box"><Icon name="check" /></span>
                      <span className="lab">{c.lab}</span>
                      <span className="who"><span className="avatar xs" style={{ background: c.bg }}>{c.initials}</span></span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ============ PROGRESS ============ */}
          <section className="block" id="progress">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Progress &amp; Stats</h2>
              <p className="block-desc">Linear bar for in-context completion, a ring for compact summaries, and a stat block for headline numbers.</p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ gap: 40, alignItems: "center" }}>
                <div className="pbar">
                  <div className="row"><span className="lab">Q3 Launch</span><span className="pct">68%</span></div>
                  <div className="track"><div className="fill" style={{ width: "68%" }}></div></div>
                </div>
                <div className="ring-wrap">
                  <div className="ring">
                    <svg width="64" height="64">
                      <circle cx="32" cy="32" r="27" fill="none" stroke="var(--surface-sunken)" strokeWidth="6" />
                      <circle ref={ringRef} className="ring-prog" cx="32" cy="32" r="27" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" />
                    </svg>
                    <span className="num">72%</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: "var(--w-semibold)", fontSize: "var(--t-sm)" }}>Sprint 24</div>
                    <div className="muted" style={{ fontSize: "var(--t-xs)" }}>18 / 25 tasks</div>
                  </div>
                </div>
                <div className="stat">
                  <div className="k">Tasks done</div>
                  <div className="v">142<span className="of"> / 168</span></div>
                  <div className="delta up">▲ 12 this week</div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ WORKLOAD ============ */}
          <section className="block" id="workload">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Workload Bar</h2>
              <p className="block-desc">
                Capacity per person across departments. Green is healthy, amber is busy, red is over-allocated — so you
                delegate to whoever has room.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="workload">
                  <div className="wl-row">
                    <span className="who"><span className="avatar xs" style={{ background: "var(--green-600)" }}>MR</span><span className="nm">Mira R.</span></span>
                    <span className="wl-bar"><span className="wl-fill ok" style={{ width: "45%" }}></span></span>
                    <span className="cap">5 / 11</span>
                  </div>
                  <div className="wl-row">
                    <span className="who"><span className="avatar xs" style={{ background: "var(--indigo-500)" }}>DK</span><span className="nm">Dana K.</span></span>
                    <span className="wl-bar"><span className="wl-fill busy" style={{ width: "78%" }}></span></span>
                    <span className="cap">9 / 11</span>
                  </div>
                  <div className="wl-row">
                    <span className="who"><span className="avatar xs" style={{ background: "var(--blue-600)" }}>JL</span><span className="nm">Jonah L.</span></span>
                    <span className="wl-bar"><span className="wl-fill over" style={{ width: "100%" }}></span></span>
                    <span className="cap">13 / 11</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ ACTIVITY ============ */}
          <section className="block" id="activity">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Activity &amp; Assignment History</h2>
              <p className="block-desc">A connected timeline of hand-offs, approvals, and reassignments — the audit trail of a task moving across departments.</p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="activity">
                  <div className="act-row">
                    <span className="act-ic done"><Icon name="check" /></span>
                    <div className="act-body"><div className="txt"><b>Sam P.</b> approved the <b>Legal review</b> gate</div><div className="time">12 minutes ago</div></div>
                  </div>
                  <div className="act-row">
                    <span className="act-ic accent"><Icon name="arrow-right-left" /></span>
                    <div className="act-body"><div className="txt"><b>Dana K.</b> handed off to <b>Engineering</b></div><div className="time">1 hour ago · Marketing → Engineering</div></div>
                  </div>
                  <div className="act-row">
                    <span className="act-ic"><Icon name="user-plus" /></span>
                    <div className="act-body"><div className="txt"><b>Jonah L.</b> was assigned by Dana K.</div><div className="time">1 hour ago</div></div>
                  </div>
                  <div className="act-row">
                    <span className="act-ic"><Icon name="message-square" /></span>
                    <div className="act-body"><div className="txt"><b>Mira R.</b> commented on <b>ORB-184</b></div><div className="time">Yesterday at 4:21 PM</div></div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ FLOW ============ */}
          <section className="block" id="flow">
            <div className="block-head">
              <div className="block-kicker">Components · signature</div>
              <h2 className="block-title">Cross-functional Flow</h2>
              <p className="block-desc">
                A flow node is a department box topped with a status bar. Edges connect them — a labeled hand-off, or a
                gated checkpoint that holds the flow until approval. Below: the atomic pieces, then a real assembled flow.
              </p>
            </div>

            <div className="grid2">
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Flow node</div></div>
                <div className="spec-stage center">
                  <div className="fnode">
                    <div className="bar prog"></div>
                    <div className="pad">
                      <div className="dept-row">
                        <span className="deptsw"><span className="sw" style={{ background: "var(--blue-500)" }}></span><span className="dname">Engineering</span></span>
                        <span className="badge prog"><span className="d"></span></span>
                      </div>
                      <div className="task-mini">Build &amp; wire the landing page · 2 open tasks</div>
                      <div className="fnode-foot">
                        <div className="avatar-stack"><span className="avatar xs" style={{ background: "var(--blue-600)" }}>JL</span><span className="avatar xs" style={{ background: "var(--green-600)" }}>MR</span></div>
                        <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Due Fri</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="spec">
                <div className="spec-head"><div className="spec-name">Flow edge</div><div className="spec-note">hand-off vs. gated</div></div>
                <div className="spec-stage col center" style={{ gap: 30 }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Design</span>
                    <div className="fedge flowing"><span className="elabel">Hand-off</span><span className="line"></span></div>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Eng</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Eng</span>
                    <div className="fedge gated"><span className="elabel">Legal gate</span><span className="line"></span></div>
                    <span className="muted" style={{ fontSize: "var(--t-xs)" }}>Deploy</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="spec">
              <div className="spec-head"><div className="spec-name">Assembled flow — Q3 Launch landing page</div><div className="spec-note">4 departments · 1 gate pending</div></div>
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="flow-showcase">
                  <div className="fnode">
                    <div className="bar done"></div>
                    <div className="pad">
                      <div className="dept-row"><span className="deptsw"><span className="sw" style={{ background: "var(--amber-500)" }}></span><span className="dname">Marketing</span></span><span className="badge done"><span className="d"></span></span></div>
                      <div className="task-mini">Brief &amp; copy approved</div>
                      <div className="fnode-foot"><span className="avatar xs" style={{ background: "var(--indigo-500)" }}>DK</span><span className="muted" style={{ fontSize: "var(--t-xs)" }}>Done</span></div>
                    </div>
                  </div>
                  <div className="fedge flowing"><span className="elabel">Hand-off</span><span className="line"></span></div>
                  <div className="fnode">
                    <div className="bar done"></div>
                    <div className="pad">
                      <div className="dept-row"><span className="deptsw"><span className="sw" style={{ background: "var(--indigo-500)" }}></span><span className="dname">Design</span></span><span className="badge done"><span className="d"></span></span></div>
                      <div className="task-mini">Mockups delivered</div>
                      <div className="fnode-foot"><span className="avatar xs" style={{ background: "var(--green-600)" }}>MR</span><span className="muted" style={{ fontSize: "var(--t-xs)" }}>Done</span></div>
                    </div>
                  </div>
                  <div className="fedge flowing"><span className="elabel">Hand-off</span><span className="line"></span></div>
                  <div className="fnode">
                    <div className="bar prog"></div>
                    <div className="pad">
                      <div className="dept-row"><span className="deptsw"><span className="sw" style={{ background: "var(--blue-500)" }}></span><span className="dname">Engineering</span></span><span className="badge prog"><span className="d"></span></span></div>
                      <div className="task-mini">Building · 2 open tasks</div>
                      <div className="fnode-foot"><span className="avatar xs" style={{ background: "var(--blue-600)" }}>JL</span><span className="muted" style={{ fontSize: "var(--t-xs)" }}>Due Fri</span></div>
                    </div>
                  </div>
                  <div className="fedge gated"><span className="elabel">Legal gate</span><span className="line"></span></div>
                  <div className="fnode">
                    <div className="bar wait"></div>
                    <div className="pad">
                      <div className="dept-row"><span className="deptsw"><span className="sw" style={{ background: "var(--red-500)" }}></span><span className="dname">Deploy</span></span><span className="badge wait"><span className="d"></span></span></div>
                      <div className="task-mini">Waiting on approval</div>
                      <div className="fnode-foot"><span className="gate pending"><Icon name="clock" />Pending</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ SLIDE-OVER ============ */}
          <section className="block" id="slideover">
            <div className="block-head">
              <div className="block-kicker">Components · interactive</div>
              <h2 className="block-title">Slide-over Panel</h2>
              <p className="block-desc">
                Task detail without leaving the list. Slides in from the right over a dimmed scrim — the only place
                (besides modals) Orbit uses a shadow.
              </p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ padding: 24, backgroundImage: "none" }}>
                <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
                  <button className="btn btn-primary" onClick={() => setSoOpen(true)} style={{ alignSelf: "flex-start" }}>
                    <Icon name="panel-right-open" />Open task detail
                  </button>
                  <div className={`slideover-demo${soOpen ? " open" : ""}`} id="so-demo">
                    <div className="so-empty-hint">Task list (click the button to open detail)</div>
                    <div className="so-scrim" onClick={() => setSoOpen(false)}></div>
                    <div className="so-panel">
                      <div className="so-head">
                        <div>
                          <div className="key">ORB-184</div>
                          <div className="ttl">Finalize hero copy and CTA</div>
                        </div>
                        <button className="btn btn-ghost icon sm close" onClick={() => setSoOpen(false)}><Icon name="x" /></button>
                      </div>
                      <div className="so-body">
                        <div className="stage-row">
                          <span className="badge prog"><span className="d"></span>In progress</span>
                          <span className="pri-label"><span className="pri high"></span>High</span>
                        </div>
                        <div className="so-field"><span className="fl">Assignee</span><div className="fv" style={{ display: "flex", alignItems: "center", gap: 8 }}><span className="avatar sm" style={{ background: "var(--indigo-500)" }}>DK</span>Dana K.</div></div>
                        <div className="so-field"><span className="fl">Department</span><div className="fv"><span className="dept"><span className="sw" style={{ background: "var(--amber-500)" }}></span>Marketing</span></div></div>
                        <div className="so-field"><span className="fl">Gate</span><div className="fv"><span className="gate pending"><Icon name="clock" />Legal review pending</span></div></div>
                        <div className="so-field"><span className="fl">Subtasks · 3 of 5</span>
                          <div className="pbar" style={{ width: "100%" }}><div className="track"><div className="fill green" style={{ width: "60%" }}></div></div></div>
                        </div>
                      </div>
                      <div className="so-foot">
                        <button className="btn btn-primary">Approve<Icon name="arrow-right" /></button>
                        <button className="btn btn-ghost" onClick={() => setSoOpen(false)}>Close</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ INBOX ============ */}
          <section className="block" id="inbox">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Inbox Row</h2>
              <p className="block-desc">Everything assigned to you, or awaiting your approval, in one stream. Unread rows carry an indigo rail.</p>
            </div>
            <div className="spec">
              <div className="spec-stage" style={{ background: "var(--surface)", backgroundImage: "none" }}>
                <div className="inbox">
                  <div className="inbox-row unread">
                    <span className="unread-dot"></span>
                    <span className="avatar sm" style={{ background: "var(--red-600)" }}>SP</span>
                    <div className="ib-body">
                      <div className="ib-top"><span className="ib-from">Sam P.</span><span className="ib-action">requested your approval</span></div>
                      <div className="ib-sub">ORB-191 · Security review sign-off before deploy</div>
                    </div>
                    <span className="ib-time">2m</span>
                  </div>
                  <div className="inbox-row unread">
                    <span className="unread-dot"></span>
                    <span className="avatar sm" style={{ background: "var(--blue-600)" }}>JL</span>
                    <div className="ib-body">
                      <div className="ib-top"><span className="ib-from">Jonah L.</span><span className="ib-action">handed off a task to you</span></div>
                      <div className="ib-sub">ORB-184 · Finalize hero copy and CTA</div>
                    </div>
                    <span className="ib-time">1h</span>
                  </div>
                  <div className="inbox-row">
                    <span className="read-dot"></span>
                    <span className="avatar sm" style={{ background: "var(--green-600)" }}>MR</span>
                    <div className="ib-body">
                      <div className="ib-top"><span className="ib-from">Mira R.</span><span className="ib-action">mentioned you</span></div>
                      <div className="ib-sub">ORB-160 · &quot;shipped the final assets — over to you&quot;</div>
                    </div>
                    <span className="ib-time">Yesterday</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ============ EMPTY STATE ============ */}
          <section className="block" id="empty">
            <div className="block-head">
              <div className="block-kicker">Components</div>
              <h2 className="block-title">Empty State</h2>
              <p className="block-desc">Friendly, never blaming. A clear next action turns an empty surface into a starting point.</p>
            </div>
            <div className="spec">
              <div className="spec-stage center" style={{ justifyContent: "center", padding: 20 }}>
                <div className="empty">
                  <span className="art"><Icon name="inbox" /></span>
                  <div className="et">Your inbox is clear</div>
                  <div className="es">Nothing needs your attention right now. New hand-offs and approval requests will land here.</div>
                  <button className="btn btn-secondary ea"><Icon name="plus" />Delegate a task</button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
