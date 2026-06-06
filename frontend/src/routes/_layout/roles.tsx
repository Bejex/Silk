import { createFileRoute, Link } from "@tanstack/react-router"
import { useEffect, useMemo, useState } from "react"
import { Icon } from "@/components/Icon"
import { RoleEditor } from "@/components/RoleEditor"
import { TopbarAvatar } from "@/components/TopbarAvatar"
import { usePermissions } from "@/hooks/usePermissions"
import {
  useDeptRoles,
  useOrg,
  useOrgRoles,
  usePermissionCatalog,
  type RoleRow,
} from "@/hooks/queries"
import {
  useCreateDeptRole,
  useCreateOrgRole,
  useDeleteDeptRole,
  useDeleteOrgRole,
  useUpdateDeptRole,
  useUpdateOrgPolicies,
  useUpdateOrgRole,
} from "@/hooks/mutations"
import { guardAnyOrgPermission } from "@/lib/rbac"
import "@/styles/screens/roles.css"

type PolicyKey =
  | "members_may_reassign"
  | "gate_required"
  | "shareholders_view_financials"
  | "admins_act_as_user"

const POLICY_DEFAULTS: Record<PolicyKey, boolean> = {
  members_may_reassign: true,
  gate_required: true,
  shareholders_view_financials: true,
  admins_act_as_user: false,
}

function PermissionMatrix({
  roles,
  permissions,
}: {
  roles: RoleRow[]
  permissions: { key: string; label: string }[]
}) {
  if (!roles.length) return null
  return (
    <div className="pm-wrap" style={{ marginTop: 18 }}>
      <div className="pm-scroll">
        <div
          className="pmatrix"
          style={{ "--cols": roles.length } as React.CSSProperties}
        >
          <div className="pm-head">
            <div className="pm-corner">Permission</div>
            {roles.map((r) => (
              <div className="pm-role" key={r.id}>
                <span className={`role-chip ${r.slug ?? "custom"}`}>
                  <span className="d"></span>
                  {r.name}
                </span>
                <span className="pm-rdesc">{r.is_system ? "System" : "Custom"}</span>
              </div>
            ))}
          </div>
          {permissions.map((perm) => (
            <div className="pm-row" key={perm.key}>
              <div className="pm-act">
                <div className="pm-act-t">{perm.label}</div>
              </div>
              {roles.map((r) => (
                <div className="pm-cell" key={r.id}>
                  {r.permissions.includes(perm.key) ? (
                    <span className="mk yes">
                      <Icon name="check" />
                    </span>
                  ) : (
                    <span className="mk no"></span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function RolesAccessPage() {
  const { data: org } = useOrg()
  const { can } = usePermissions()
  const { data: catalog } = usePermissionCatalog()
  const { data: orgRoles = [] } = useOrgRoles()
  const { data: deptRoles = [] } = useDeptRoles()
  const updatePolicies = useUpdateOrgPolicies()
  const createOrgRole = useCreateOrgRole()
  const updateOrgRole = useUpdateOrgRole()
  const deleteOrgRole = useDeleteOrgRole()
  const createDeptRole = useCreateDeptRole()
  const updateDeptRole = useUpdateDeptRole()
  const deleteDeptRole = useDeleteDeptRole()

  const canManageRoles = can("roles.manage")
  const canManagePolicies = can("organization.policies")

  const [policies, setPolicies] = useState<Record<PolicyKey, boolean>>(POLICY_DEFAULTS)
  const [editor, setEditor] = useState<{
    level: "org" | "dept"
    role: RoleRow | null
  } | null>(null)

  useEffect(() => {
    const stored = (org?.settings as { policies?: Partial<Record<PolicyKey, boolean>> } | null)
      ?.policies
    setPolicies({ ...POLICY_DEFAULTS, ...(stored ?? {}) })
  }, [org?.settings])

  const orgPerms = useMemo(() => catalog?.org ?? [], [catalog])
  const deptPerms = useMemo(() => catalog?.dept ?? [], [catalog])

  function onToggle(key: PolicyKey, locked: boolean) {
    if (locked || !canManagePolicies || !org) return
    const next = { ...policies, [key]: !policies[key] }
    setPolicies(next)
    updatePolicies.mutate({ orgId: org.id, policies: next })
  }

  async function handleSave(v: { name: string; description: string; permissions: string[] }) {
    if (!editor) return
    if (editor.role) {
      if (editor.level === "org") {
        await updateOrgRole.mutateAsync({
          roleId: editor.role.id,
          name: editor.role.is_system ? undefined : v.name,
          description: v.description,
          permissions: v.permissions,
        })
      } else {
        await updateDeptRole.mutateAsync({
          roleId: editor.role.id,
          name: editor.role.is_system ? undefined : v.name,
          description: v.description,
          permissions: v.permissions,
        })
      }
    } else if (editor.level === "org") {
      await createOrgRole.mutateAsync(v)
    } else {
      await createDeptRole.mutateAsync(v)
    }
    setEditor(null)
  }

  async function handleDelete() {
    if (!editor?.role) return
    if (editor.level === "org") await deleteOrgRole.mutateAsync(editor.role.id)
    else await deleteDeptRole.mutateAsync(editor.role.id)
    setEditor(null)
  }

  const pending =
    createOrgRole.isPending ||
    updateOrgRole.isPending ||
    deleteOrgRole.isPending ||
    createDeptRole.isPending ||
    updateDeptRole.isPending ||
    deleteDeptRole.isPending

  return (
    <div className="scr-roles">
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h2 style={{ fontSize: "var(--t-h2)", fontWeight: "var(--w-bold)", letterSpacing: "-0.02em", color: "var(--fg)" }}>
            Roles &amp; access
          </h2>
          <span className="rc-tag" style={{ padding: "3px 8px", borderRadius: "var(--r-full)", background: "var(--accent-tint)", border: "1px solid var(--accent-tint-bd)", color: "var(--accent-text)", fontSize: "var(--t-micro)", fontWeight: "var(--w-semibold)", textTransform: "uppercase" }}>
            Admin
          </span>
        </div>
        <div className="spacer"></div>
        <TopbarAvatar />
      </header>

      <div className="page">
        <div className="page-inner">
          <div className="rcol">
            <div className="rlede">
              <h1>How access works in Orbit</h1>
              <p>
                Organization roles set workspace-wide capabilities. Department roles set what members
                can do inside each department. Assign roles in{" "}
                <Link to="/users" style={{ color: "var(--accent-text)", fontWeight: "var(--w-semibold)" }}>
                  People
                </Link>{" "}
                and per-department in{" "}
                <Link to="/departments" style={{ color: "var(--accent-text)", fontWeight: "var(--w-semibold)" }}>
                  Departments
                </Link>
                .
              </p>
            </div>

            <section className="rsec">
              <div className="rsec-h">
                <div className="rsec-k">Level 1 · Organization</div>
                <div className="rsec-t">Organization roles</div>
                <div className="rsec-d">Workspace-wide permissions. System roles are seeded; admins can add custom roles.</div>
              </div>
              {canManageRoles && (
                <div style={{ marginBottom: 12 }}>
                  <button className="btn btn-primary" onClick={() => setEditor({ level: "org", role: null })}>
                    <Icon name="plus" />
                    Create org role
                  </button>
                </div>
              )}
              <div className="rolecards">
                {orgRoles.map((r) => (
                  <div className="rolecard" key={r.id}>
                    <div className="rc-top">
                      <span className={`rc-ic tile-${r.slug ?? "member"}`}>
                        <Icon name={r.slug === "admin" ? "shield-check" : r.slug === "shareholder" ? "eye" : "user"} />
                      </span>
                      <div>
                        <div className="rc-nm">{r.name}</div>
                        <div className="rc-tag">{r.is_system ? "System" : "Custom"}</div>
                      </div>
                    </div>
                    <div className="rc-desc">{r.description ?? "—"}</div>
                    {canManageRoles && (
                      <button
                        className="btn btn-ghost rc-action"
                        onClick={() => setEditor({ level: "org", role: r })}
                      >
                        <Icon name="pencil" />
                        {r.is_system ? "Edit permissions" : "Edit role"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <PermissionMatrix roles={orgRoles} permissions={orgPerms} />
            </section>

            <section className="rsec">
              <div className="rsec-h">
                <div className="rsec-k">Level 2 · Department</div>
                <div className="rsec-t">Department roles</div>
                <div className="rsec-d">Applied per department membership. System templates plus custom roles.</div>
              </div>
              {canManageRoles && (
                <div style={{ marginBottom: 12 }}>
                  <button className="btn btn-primary" onClick={() => setEditor({ level: "dept", role: null })}>
                    <Icon name="plus" />
                    Create dept role
                  </button>
                </div>
              )}
              <div className="rolecards">
                {deptRoles.map((r) => (
                  <div className="rolecard" key={r.id}>
                    <div className="rc-top">
                      <span className="rc-ic tile-member">
                        <Icon name="users" />
                      </span>
                      <div>
                        <div className="rc-nm">{r.name}</div>
                        <div className="rc-tag">{r.is_system ? "System" : "Custom"}</div>
                      </div>
                    </div>
                    <div className="rc-desc">{r.description ?? "—"}</div>
                    {canManageRoles && (
                      <button
                        className="btn btn-ghost rc-action"
                        onClick={() => setEditor({ level: "dept", role: r })}
                      >
                        <Icon name="pencil" />
                        {r.is_system ? "Edit permissions" : "Edit role"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <PermissionMatrix roles={deptRoles} permissions={deptPerms} />
            </section>

            <section className="rsec">
              <div className="rsec-h">
                <div className="rsec-k">Policies</div>
                <div className="rsec-t">Organization policies</div>
                <div className="rsec-d">Fine-tune behavior on top of role permissions.</div>
              </div>
              <div className="policies">
                {(
                  [
                    ["members_may_reassign", "Members may reassign tasks", false],
                    ["gate_required", "Gate approval required", true],
                    ["shareholders_view_financials", "Shareholders view financials", false],
                    ["admins_act_as_user", "Admins can act as user", false],
                  ] as [PolicyKey, string, boolean][]
                ).map(([key, label, locked]) => (
                  <div className="pol-row" key={key}>
                    <span>{label}</span>
                    <button
                      className={`tog ${policies[key] ? "on" : ""}`}
                      disabled={locked || !canManagePolicies}
                      onClick={() => onToggle(key, locked)}
                      aria-pressed={policies[key]}
                    />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>

      {editor && (
        <RoleEditor
          open
          level={editor.level}
          role={editor.role}
          permissions={editor.level === "org" ? orgPerms : deptPerms}
          canEdit={canManageRoles}
          pending={pending}
          onClose={() => setEditor(null)}
          onSave={handleSave}
          onDelete={editor.role && !editor.role.is_system ? handleDelete : undefined}
        />
      )}
    </div>
  )
}

export const Route = createFileRoute("/_layout/roles")({
  component: RolesAccessPage,
  beforeLoad: () =>
    guardAnyOrgPermission(["roles.manage", "organization.policies", "users.manage"]),
})
