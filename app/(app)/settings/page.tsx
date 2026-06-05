"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { useMe, useOrg } from "@/hooks/queries";
import {
  useUpdateOrganization,
  useUpdateOrgPolicies,
  useUploadOrgLogo,
  useRemoveOrgLogo,
} from "@/hooks/mutations";
import { initials } from "@/lib/format";
import { ORG_ROLE_LABEL } from "@/lib/enums";
import "@/styles/screens/wssettings.css";

/* Admin · Workspace settings home (General). Ported from the design bundle's
 * "Orbit Workspace Settings Home.html" + orbit-wssettings.css. Admin-only —
 * non-admins see the permission .empty. The org name, default theme, and the
 * three policy switches are tracked as local "dirty" state and persist together
 * on Save (useUpdateOrganization + useUpdateOrgPolicies); the logo replace/remove
 * are immediate via their dedicated mutations.
 *
 * Policy keys (organization.settings.policies):
 *   gate_required      — reused from Roles & access; "require approval for
 *                        cross-dept hand-offs". Enforced by the flow engine.
 *   members_may_dm     — new; NOT RLS-enforced yet (see docs/design-gaps).
 *   only_admins_invite — new; NOT RLS-enforced yet (see docs/design-gaps). */

type Theme = "light" | "dark" | "system";

const TABS = ["General", "Notifications", "Instance"] as const;

const POLICY_KEYS = ["gate_required", "members_may_dm", "only_admins_invite"] as const;
type PolicyKey = (typeof POLICY_KEYS)[number];

const POLICY_DEFAULTS: Record<PolicyKey, boolean> = {
  gate_required: true,
  members_may_dm: true,
  only_admins_invite: false,
};

const HUB_LINKS = [
  {
    href: "/users",
    icon: "users-round",
    title: "People",
    desc: "Members, invitations, and account status.",
  },
  {
    href: "/departments",
    icon: "building-2",
    title: "Departments",
    desc: "Teams, leads, and hand-off routing.",
  },
  {
    href: "/roles",
    icon: "shield-check",
    title: "Roles & access",
    desc: "Permission sets and who can administer the workspace.",
  },
  {
    href: "/settings/notifications",
    icon: "bell",
    title: "Notifications",
    desc: "Org defaults for what reaches members, and how.",
  },
] as const;

export default function WorkspaceSettingsPage() {
  const { theme, toggle } = useTheme();
  const { data: me, isLoading: meLoading } = useMe();
  const { data: org, isLoading: orgLoading } = useOrg();
  const updateOrg = useUpdateOrganization();
  const updatePolicies = useUpdateOrgPolicies();
  const uploadLogo = useUploadOrgLogo();
  const removeLogo = useRemoveOrgLogo();

  const profile = me?.profile ?? null;
  const isAdmin = profile?.org_role === "admin";

  // Local mirror of the persisted org settings, hydrated once from the query.
  const [name, setName] = useState("");
  const [defaultTheme, setDefaultTheme] = useState<Theme>("light");
  const [policies, setPolicies] = useState<Record<PolicyKey, boolean>>(POLICY_DEFAULTS);
  const server = useRef<{ name: string; defaultTheme: Theme; policies: Record<PolicyKey, boolean> } | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    if (!org || hydrated.current) return;
    const settings = (org.settings as { default_theme?: Theme; policies?: Partial<Record<PolicyKey, boolean>> } | null) ?? {};
    const next = {
      name: org.name ?? "",
      defaultTheme: (settings.default_theme ?? "light") as Theme,
      policies: { ...POLICY_DEFAULTS, ...(settings.policies ?? {}) },
    };
    setName(next.name);
    setDefaultTheme(next.defaultTheme);
    setPolicies(next.policies);
    server.current = next;
    hydrated.current = true;
  }, [org]);

  // Dirty = local name / theme / policies differ from the persisted snapshot.
  const dirty =
    !!server.current &&
    (name !== server.current.name ||
      defaultTheme !== server.current.defaultTheme ||
      POLICY_KEYS.some((k) => policies[k] !== server.current!.policies[k]));

  // The sticky save bar is shown via the design's `body.is-dirty` hook.
  useEffect(() => {
    document.body.classList.toggle("is-dirty", dirty);
    return () => document.body.classList.remove("is-dirty");
  }, [dirty]);

  function onSave() {
    if (!org || !server.current) return;
    if (name !== server.current.name || defaultTheme !== server.current.defaultTheme) {
      updateOrg.mutate({
        orgId: org.id,
        ...(name !== server.current.name ? { name } : {}),
        ...(defaultTheme !== server.current.defaultTheme ? { defaultTheme } : {}),
      });
    }
    if (POLICY_KEYS.some((k) => policies[k] !== server.current!.policies[k])) {
      // Merge our three keys onto whatever else lives under settings.policies
      // (e.g. the Roles & access keys) so we never clobber them.
      const stored = (org.settings as { policies?: Record<string, boolean> } | null)?.policies ?? {};
      updatePolicies.mutate({ orgId: org.id, policies: { ...stored, ...policies } });
    }
    server.current = { name, defaultTheme, policies };
    setPolicies({ ...policies }); // re-evaluate dirty against the new snapshot
  }

  function onCancel() {
    if (!server.current) return;
    setName(server.current.name);
    setDefaultTheme(server.current.defaultTheme);
    setPolicies(server.current.policies);
  }

  function onLogoFile(file: File | null | undefined) {
    if (!file || !file.type.startsWith("image/") || !org) return;
    uploadLogo.mutate({ orgId: org.id, file });
  }

  const avatarText = profile ? initials(profile.full_name, profile.email) : "··";
  const avatarColor = profile?.avatar_color ?? "var(--indigo-500)";
  const logoUrl = org?.logo_url ?? null;
  const logoInitial = (org?.name ?? "").trim().charAt(0).toUpperCase() || "·";
  const loading = meLoading || orgLoading;

  return (
    <>
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "var(--t-h2)", fontWeight: "var(--w-bold)", letterSpacing: "-0.02em", color: "var(--fg)" }}>
            Workspace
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
        <div className="spacer" />
        <button className="icon-btn" onClick={toggle} aria-label="Toggle theme">
          <Icon name={theme === "dark" ? "sun" : "moon-star"} />
        </button>
        <span className="avatar sm" style={{ background: avatarColor }}>
          {avatarText}
        </span>
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="scr-wss" data-screen-label="Workspace settings">
            {/* settings tab strip */}
            <div className="settings-tabs">
              <div className="seg" role="tablist" aria-label="Workspace settings sections">
                <span className="active" role="tab" aria-selected="true">
                  General
                </span>
                <Link href="/settings/notifications" role="tab">
                  Notifications
                </Link>
                <span role="tab" aria-disabled="true">
                  Instance
                </span>
              </div>
            </div>

            {loading ? (
              /* ============ LOADING ============ */
              <div className="wss-loading">
                <div className="sk" style={{ width: 120, height: 30, marginBottom: 26, borderRadius: "var(--r)" }} />
                <div className="sk" style={{ width: 160, height: 13, marginBottom: 13 }} />
                <div className="sk-card">
                  <div className="sk-row"><div className="sk" style={{ flex: 1, height: 38 }} /></div>
                  <div className="sk-row">
                    <div className="sk" style={{ width: 60, height: 60, borderRadius: "var(--r-lg)" }} />
                    <div className="sk" style={{ flex: 1, height: 60, borderRadius: "var(--r-lg)" }} />
                  </div>
                  <div className="sk-row"><div className="sk" style={{ width: 240, height: 38, borderRadius: "var(--r)" }} /></div>
                </div>
                <div className="sk" style={{ width: 140, height: 13, marginBottom: 13 }} />
                <div className="sk-card">
                  <div className="sk-row"><div className="sk" style={{ width: 36, height: 36, borderRadius: "var(--r)" }} /><div className="sk" style={{ flex: 1, height: 34 }} /></div>
                  <div className="sk-row"><div className="sk" style={{ width: 36, height: 36, borderRadius: "var(--r)" }} /><div className="sk" style={{ flex: 1, height: 34 }} /></div>
                  <div className="sk-row"><div className="sk" style={{ width: 36, height: 36, borderRadius: "var(--r)" }} /><div className="sk" style={{ flex: 1, height: 34 }} /></div>
                </div>
              </div>
            ) : !isAdmin ? (
              /* ============ DENIED (non-admin) ============ */
              <div className="wss-denied">
                <div className="empty">
                  <span className="art">
                    <Icon name="lock" />
                  </span>
                  <div className="et">Admin access required</div>
                  <div className="es">
                    Workspace settings are managed by workspace admins. Ask an admin to make changes, or request
                    the role from Roles &amp; access.
                  </div>
                  <div className="who">
                    <span className="avatar xs" style={{ background: avatarColor }}>
                      {avatarText}
                    </span>
                    <span className="nm">Signed in as {profile?.full_name ?? profile?.email ?? "you"}</span>
                    <span className="role">· {profile ? ORG_ROLE_LABEL[profile.org_role] : ""}</span>
                  </div>
                  <div className="ea">
                    <Link className="btn btn-secondary" href="/my-work">
                      <Icon name="arrow-left" />
                      Back to My Work
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              /* ============ READY (populated) ============ */
              <div className="wss-content">
                <div className="wss-head">
                  <h1 className="wss-title">General</h1>
                  <p className="wss-sub">
                    Your organization&apos;s identity, the admin areas you manage, and org-wide policies.
                  </p>
                </div>

                {/* ORGANIZATION */}
                <section className="sec">
                  <div className="sec-h">
                    <span className="sec-t">Organization</span>
                    <span className="sec-n">Shown across every workspace surface</span>
                  </div>
                  <div className="card">
                    <div className="field">
                      <div className="flabel">Organization name</div>
                      <div className="fhelp">Appears in the sidebar, on invitations, and in audit exports.</div>
                      <input
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-label="Organization name"
                      />
                    </div>

                    <div className="field">
                      <div className="flabel">Logo</div>
                      <div className="fhelp">A square PNG or SVG, at least 256×256, works best.</div>
                      <div className="logo-row">
                        <div className="logo-now">
                          <span className="logo-av" id="logo-av">
                            {logoUrl ? <img src={logoUrl} alt="Workspace logo" /> : logoInitial}
                          </span>
                          <button
                            className="btn btn-secondary sm"
                            onClick={() => document.getElementById("logo-input")?.click()}
                            disabled={uploadLogo.isPending}
                          >
                            <Icon name="image-up" />
                            Replace
                          </button>
                          {logoUrl && (
                            <button
                              className="btn btn-ghost sm"
                              onClick={() => org && removeLogo.mutate({ orgId: org.id })}
                              disabled={removeLogo.isPending}
                            >
                              <Icon name="trash-2" />
                              Remove
                            </button>
                          )}
                        </div>
                        <label
                          className="dropzone"
                          htmlFor="logo-input"
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.add("drag");
                          }}
                          onDragLeave={(e) => e.currentTarget.classList.remove("drag")}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove("drag");
                            onLogoFile(e.dataTransfer.files?.[0]);
                          }}
                        >
                          <span className="dz-ic">
                            <Icon name="cloud-upload" />
                          </span>
                          <span className="dz-txt">
                            <span className="dz-t">
                              Drop an image here, or <b>browse</b>
                            </span>
                            <span className="dz-s">PNG, SVG or JPG · up to 2&nbsp;MB</span>
                          </span>
                          <input
                            type="file"
                            id="logo-input"
                            accept="image/*"
                            hidden
                            onChange={(e) => onLogoFile(e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="field">
                      <div className="flabel">Default theme</div>
                      <div className="fhelp">
                        The appearance new members start with. Everyone can override it for themselves.
                      </div>
                      <div className="theme-seg seg" role="radiogroup" aria-label="Default theme">
                        {(
                          [
                            { opt: "light", icon: "sun", label: "Light" },
                            { opt: "dark", icon: "moon", label: "Dark" },
                            { opt: "system", icon: "monitor", label: "System" },
                          ] as const
                        ).map((t) => (
                          <button
                            key={t.opt}
                            className={defaultTheme === t.opt ? "active" : ""}
                            role="radio"
                            aria-checked={defaultTheme === t.opt}
                            onClick={() => setDefaultTheme(t.opt)}
                          >
                            <Icon name={t.icon} />
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {/* WORKSPACE HUB */}
                <section className="sec">
                  <div className="sec-h">
                    <span className="sec-t">Workspace</span>
                    <span className="sec-n">Jump to the areas you manage</span>
                  </div>
                  <div className="card">
                    <div className="hub">
                      {HUB_LINKS.map((h) => (
                        <Link key={h.href} className="hub-link" href={h.href}>
                          <span className="hub-ic">
                            <Icon name={h.icon} />
                          </span>
                          <span className="hub-body">
                            <span className="hub-t">{h.title}</span>
                            <span className="hub-s">{h.desc}</span>
                          </span>
                          <span className="hub-chev">
                            <Icon name="chevron-right" />
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </section>

                {/* POLICIES */}
                <section className="sec">
                  <div className="sec-h">
                    <span className="sec-t">Policies</span>
                    <span className="sec-n">Apply to everyone in {org?.name ?? "your workspace"}</span>
                  </div>
                  <div className="card">
                    <div className="pol">
                      <PolicyRow
                        title="Require approval for cross-department hand-offs"
                        desc="Work routed to another department must be accepted by its lead before it starts."
                        on={policies.gate_required}
                        onToggle={() => setPolicies((p) => ({ ...p, gate_required: !p.gate_required }))}
                      />
                      <PolicyRow
                        title="Allow members to create direct messages"
                        desc="Members can start private 1:1 and group conversations outside of projects."
                        on={policies.members_may_dm}
                        onToggle={() => setPolicies((p) => ({ ...p, members_may_dm: !p.members_may_dm }))}
                      />
                      <PolicyRow
                        title="Only admins can invite new people"
                        desc="When on, members must request an invitation instead of sending one directly."
                        on={policies.only_admins_invite}
                        onToggle={() => setPolicies((p) => ({ ...p, only_admins_invite: !p.only_admins_invite }))}
                      />
                    </div>
                  </div>
                  <div className="wss-foot-note">
                    <Icon name="shield" />
                    <span>
                      Policy changes apply org-wide and are recorded in the <b>audit log</b>. Members see the new
                      behavior on their next action.
                    </span>
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================== STICKY SAVE BAR ===================== */}
      <div className="wss-savebar">
        <div className="wss-savebar-inner">
          <span className="dirty-note">
            <span className="d" />
            Unsaved changes
          </span>
          <span className="spacer" />
          <button className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={onSave}
            disabled={updateOrg.isPending || updatePolicies.isPending}
          >
            <Icon name="check" />
            Save changes
          </button>
        </div>
      </div>
    </>
  );
}

function PolicyRow({
  title,
  desc,
  on,
  onToggle,
}: {
  title: string;
  desc: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="pol-row">
      <div className="pol-body">
        <div className="pol-t">{title}</div>
        <div className="pol-s">{desc}</div>
      </div>
      <button
        className={`switch${on ? " on" : ""}`}
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
      >
        <span className="knob" />
      </button>
    </div>
  );
}
