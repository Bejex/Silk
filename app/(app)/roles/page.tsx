"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { useOrg, useMe } from "@/hooks/queries";
import { useUpdateOrgPolicies } from "@/hooks/mutations";
import { initials } from "@/lib/format";
import "@/styles/screens/roles.css";

/* Org admin · Roles & access. Read-only policy reference: organization roles +
 * department roles with permission matrices, plus the four org-level policy
 * toggles. The toggles are the only interactive part — they persist to
 * organization.settings.policies via useUpdateOrgPolicies (Admin-only). Ported
 * from the Orbit prototype; the gate-approval policy is locked on by design. */

type PolicyKey =
  | "members_may_reassign"
  | "gate_required"
  | "shareholders_view_financials"
  | "admins_act_as_user";

const POLICY_DEFAULTS: Record<PolicyKey, boolean> = {
  members_may_reassign: true,
  gate_required: true,
  shareholders_view_financials: true,
  admins_act_as_user: false,
};

export default function RolesAccessPage() {
  const { theme, toggle } = useTheme();
  const { data: org } = useOrg();
  const { data: me } = useMe();
  const updatePolicies = useUpdateOrgPolicies();

  const isAdmin = me?.profile?.org_role === "admin";

  // Local toggle state, seeded from persisted org policies (with defaults).
  const [policies, setPolicies] = useState<Record<PolicyKey, boolean>>(POLICY_DEFAULTS);
  useEffect(() => {
    const stored = (org?.settings as { policies?: Partial<Record<PolicyKey, boolean>> } | null)
      ?.policies;
    setPolicies({ ...POLICY_DEFAULTS, ...(stored ?? {}) });
  }, [org?.settings]);

  function onToggle(key: PolicyKey, locked: boolean) {
    if (locked || !isAdmin || !org) return;
    const next = { ...policies, [key]: !policies[key] };
    setPolicies(next);
    updatePolicies.mutate({ orgId: org.id, policies: next });
  }

  const avatarText = me?.profile ? initials(me.profile.full_name, me.profile.email) : "DK";
  const avatarColor = me?.profile?.avatar_color ?? "var(--indigo-500)";

  return (
    <div className="scr-roles">
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h2
            style={{
              fontSize: "var(--t-h2)",
              fontWeight: "var(--w-bold)",
              letterSpacing: "-0.02em",
              color: "var(--fg)",
            }}
          >
            Roles &amp; access
          </h2>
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
        <button className="icon-btn" onClick={toggle} aria-label="Toggle theme">
          <Icon name={theme === "dark" ? "sun" : "moon-star"} />
        </button>
        <span className="avatar sm" style={{ background: avatarColor }}>
          {avatarText}
        </span>
      </header>

      {!isAdmin ? (
        /* Roles & access is an admin-only reference; non-admins get a denied state. */
        <div className="page">
          <div className="page-inner">
            <div className="empty">
              <span className="art">
                <Icon name="lock" />
              </span>
              <div className="et">Admin access required</div>
              <div className="es">
                Roles &amp; access is the workspace policy reference, managed by workspace admins. Ask an admin
                for changes, or request the role.
              </div>
              <div className="ea">
                <Link className="btn btn-secondary" href="/my-work">
                  <Icon name="arrow-left" />
                  Back to My Work
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="page">
        <div className="page-inner">
          <div className="rcol">
            {/* lede */}
            <div className="rlede">
              <h1>How access works in Silk</h1>
              <p>
                Access is granted on two levels. An <b>organization role</b> sets what someone can do
                across the whole workspace. A <b>department role</b> sets what they can do inside each
                department they belong to. This page is the read-only policy reference — actual people
                are assigned roles in{" "}
                <Link
                  href="/users"
                  style={{ color: "var(--accent-text)", fontWeight: "var(--w-semibold)" }}
                >
                  People
                </Link>{" "}
                and per-department in{" "}
                <Link
                  href="/departments"
                  style={{ color: "var(--accent-text)", fontWeight: "var(--w-semibold)" }}
                >
                  Departments
                </Link>
                .
              </p>
            </div>

            {/* ORG ROLES */}
            <section className="rsec">
              <div className="rsec-h">
                <div className="rsec-k">Level 1 · Organization</div>
                <div className="rsec-t">Organization roles</div>
                <div className="rsec-d">
                  Every member has exactly one organization role. It controls workspace-wide
                  visibility and configuration.
                </div>
              </div>

              <div className="rolecards">
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-share">
                      <Icon name="eye" />
                    </span>
                    <div>
                      <div className="rc-nm">Shareholder</div>
                      <div className="rc-tag">Oversight</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Governance and visibility across the whole portfolio — without touching the
                    configuration.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Org-wide portfolio &amp; health dashboards
                    </li>
                    <li>
                      <Icon name="check" />
                      Read access to every project &amp; flow
                    </li>
                    <li>
                      <Icon name="check" />
                      No configuration or execution rights
                    </li>
                  </ul>
                </div>
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-admin">
                      <Icon name="shield-check" />
                    </span>
                    <div>
                      <div className="rc-nm">Admin</div>
                      <div className="rc-tag">Operator</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Runs the workspace: users, departments, projects and settings. The superset of all
                    rights.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Full control of users &amp; departments
                    </li>
                    <li>
                      <Icon name="check" />
                      Assigns roles, edits workspace settings
                    </li>
                    <li>
                      <Icon name="check" />
                      Inherits every Member capability
                    </li>
                  </ul>
                </div>
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-member">
                      <Icon name="user" />
                    </span>
                    <div>
                      <div className="rc-nm">Member</div>
                      <div className="rc-tag">Contributor</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Does the work inside the departments they belong to. What else they can do is set
                    per department.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Works tasks in their departments
                    </li>
                    <li>
                      <Icon name="check" />
                      Updates status &amp; comments on their work
                    </li>
                    <li>
                      <Icon name="check" />
                      Department role decides the rest
                    </li>
                  </ul>
                </div>
              </div>

              {/* org matrix */}
              <div className="pm-wrap" style={{ marginTop: 18 }}>
                <div className="pm-scroll">
                  <div className="pmatrix" style={{ "--cols": 3 } as React.CSSProperties}>
                    <div className="pm-head">
                      <div className="pm-corner">Action</div>
                      <div className="pm-role">
                        <span className="role-chip share">
                          <span className="d"></span>Shareholder
                        </span>
                        <span className="pm-rdesc">Oversight</span>
                      </div>
                      <div className="pm-role">
                        <span className="role-chip admin">
                          <span className="d"></span>Admin
                        </span>
                        <span className="pm-rdesc">Operator</span>
                      </div>
                      <div className="pm-role">
                        <span className="role-chip member">
                          <span className="d"></span>Member
                        </span>
                        <span className="pm-rdesc">Contributor</span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">View org-wide portfolio &amp; reports</div>
                        <div className="pm-act-s">Read-only governance view across all projects</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">View all departments &amp; projects</div>
                        <div className="pm-act-s">Members see only departments they belong to</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Create &amp; archive projects</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Create &amp; manage departments</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Invite &amp; deactivate users</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Assign organization roles</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Edit workspace settings</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Work on tasks in their departments</div>
                        <div className="pm-act-s">Subject to the department role below</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* DEPARTMENT ROLES */}
            <section className="rsec">
              <div className="rsec-h">
                <div className="rsec-k">Level 2 · Per department</div>
                <div className="rsec-t">Department roles</div>
                <div className="rsec-d">
                  Inside each department a member holds one department role. The same person can be an
                  Owner in one department and a Member in another.
                </div>
              </div>

              <div className="rolecards">
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-owner">
                      <Icon name="crown" />
                    </span>
                    <div>
                      <div className="rc-nm">Owner</div>
                      <div className="rc-tag">Accountable</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Accountable for what the department ships. Controls membership, gates and
                    configuration.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Manages members &amp; approves gates
                    </li>
                    <li>
                      <Icon name="check" />
                      Edits department settings &amp; flow
                    </li>
                    <li>
                      <Icon name="check" />
                      Everything a PM can do
                    </li>
                  </ul>
                </div>
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-pm">
                      <Icon name="clipboard-list" />
                    </span>
                    <div>
                      <div className="rc-nm">PM</div>
                      <div className="rc-tag">Runs the work</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Plans and drives the work day to day, but doesn&apos;t change who is in the
                    department.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Creates, assigns &amp; sequences tasks
                    </li>
                    <li>
                      <Icon name="check" />
                      Manages the board, flow &amp; gates
                    </li>
                    <li>
                      <Icon name="check" />
                      Cannot change membership or settings
                    </li>
                  </ul>
                </div>
                <div className="rolecard">
                  <div className="rc-top">
                    <span className="rc-ic tile-member">
                      <Icon name="user" />
                    </span>
                    <div>
                      <div className="rc-nm">Member</div>
                      <div className="rc-tag">Executes</div>
                    </div>
                  </div>
                  <div className="rc-desc">
                    Carries out the tasks assigned to them and keeps their status up to date.
                  </div>
                  <ul className="rc-caps">
                    <li>
                      <Icon name="check" />
                      Executes assigned tasks
                    </li>
                    <li>
                      <Icon name="check" />
                      Updates status &amp; collaborates
                    </li>
                    <li>
                      <Icon name="check" />
                      Reassign rights set by org policy
                    </li>
                  </ul>
                </div>
              </div>

              {/* dept matrix */}
              <div className="pm-wrap" style={{ marginTop: 18 }}>
                <div className="pm-scroll">
                  <div className="pmatrix" style={{ "--cols": 3 } as React.CSSProperties}>
                    <div className="pm-head">
                      <div className="pm-corner">Action</div>
                      <div className="pm-role">
                        <span className="role-chip owner">
                          <span className="d"></span>Owner
                        </span>
                        <span className="pm-rdesc">Accountable</span>
                      </div>
                      <div className="pm-role">
                        <span className="role-chip pm">
                          <span className="d"></span>PM
                        </span>
                        <span className="pm-rdesc">Runs work</span>
                      </div>
                      <div className="pm-role">
                        <span className="role-chip member">
                          <span className="d"></span>Member
                        </span>
                        <span className="pm-rdesc">Executes</span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">View board, flow &amp; all tasks</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Create &amp; edit any task</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Assign &amp; reassign tasks</div>
                        <div className="pm-act-s">
                          Member reassign is governed by an org policy ↓
                        </div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span
                          className="mk pol"
                          title='Controlled by the "Members may reassign" policy below'
                        >
                          <Icon name="sliders-horizontal" />
                        </span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Update status on assigned tasks</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Approve / reject hand-off gates</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Configure the department flow</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Manage department members</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                    <div className="pm-row">
                      <div className="pm-act">
                        <div className="pm-act-t">Edit department name, color &amp; settings</div>
                      </div>
                      <div className="pm-cell">
                        <span className="mk yes">
                          <Icon name="check" />
                        </span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                      <div className="pm-cell">
                        <span className="mk no"></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pm-legend">
                <span className="lg">
                  <span className="mk yes">
                    <Icon name="check" />
                  </span>
                  Allowed
                </span>
                <span className="lg">
                  <span className="mk no"></span>Not allowed
                </span>
                <span className="lg">
                  <span className="mk pol">
                    <Icon name="sliders-horizontal" />
                  </span>
                  Controlled by an org policy
                </span>
              </div>
            </section>

            {/* ORG POLICIES */}
            <section className="rsec" id="policies">
              <div className="rsec-h">
                <div className="rsec-k">Organization</div>
                <div className="rsec-t">Org-level policies</div>
                <div className="rsec-d">
                  Workspace-wide rules that adjust the matrices above. Only Admins can change these.
                </div>
              </div>

              <div className="policy-list">
                <div className="policy">
                  <div className="pbody">
                    <div className="pt">Members may reassign tasks within their department</div>
                    <div className="ps">
                      When on, a Member can hand one of their tasks to a teammate in the same
                      department without a PM. This controls the <span className="lnk">highlighted cell</span> in the
                      department matrix above.
                    </div>
                  </div>
                  <button
                    className={`switch${policies.members_may_reassign ? " on" : ""}`}
                    onClick={() => onToggle("members_may_reassign", false)}
                    disabled={!isAdmin}
                    aria-label="Toggle policy"
                    aria-pressed={policies.members_may_reassign}
                  >
                    <span className="knob"></span>
                  </button>
                </div>
                <div className="policy">
                  <div className="pbody">
                    <div className="pt">Require gate approval before hand-off</div>
                    <div className="ps">
                      Work cannot move to the next department until the current approval gate is
                      signed off. Core to Silk&apos;s flow model — cannot be disabled.
                    </div>
                  </div>
                  <button
                    className={`switch${policies.gate_required ? " on" : ""} locked`}
                    disabled
                    aria-label="Locked policy"
                  >
                    <span className="knob"></span>
                  </button>
                </div>
                <div className="policy">
                  <div className="pbody">
                    <div className="pt">Shareholders can view financial targets</div>
                    <div className="ps">
                      Exposes per-project budget and burn figures on the portfolio dashboard to the
                      Shareholder role.
                    </div>
                  </div>
                  <button
                    className={`switch${policies.shareholders_view_financials ? " on" : ""}`}
                    onClick={() => onToggle("shareholders_view_financials", false)}
                    disabled={!isAdmin}
                    aria-label="Toggle policy"
                    aria-pressed={policies.shareholders_view_financials}
                  >
                    <span className="knob"></span>
                  </button>
                </div>
                <div className="policy">
                  <div className="pbody">
                    <div className="pt">Admins may act on behalf of a user</div>
                    <div className="ps">
                      Lets an Admin temporarily view the workspace as another user for support. All
                      actions are recorded in the audit log.
                    </div>
                  </div>
                  <button
                    className={`switch${policies.admins_act_as_user ? " on" : ""}`}
                    onClick={() => onToggle("admins_act_as_user", false)}
                    disabled={!isAdmin}
                    aria-label="Toggle policy"
                    aria-pressed={policies.admins_act_as_user}
                  >
                    <span className="knob"></span>
                  </button>
                </div>
              </div>

              <div className="rnote">
                <Icon name="info" />
                <div className="nt">
                  Changes apply to <b>everyone</b> in the workspace immediately. Per-person and
                  per-department assignments live in People and Departments.
                </div>
              </div>
            </section>
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
