import { createFileRoute } from "@tanstack/react-router"

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { TopbarAvatar } from "@/components/TopbarAvatar";
import { useDepartments, useDeptRoles, useProfiles, useOrg } from "@/hooks/queries";
import {
  useCreateDepartment,
  useAddDepartmentMember,
  useRemoveDepartmentMember,
  useUpdateDeptMemberRole,
} from "@/hooks/mutations";
import { guardOrgPermission } from "@/lib/rbac";
import { usePermissions } from "@/hooks/usePermissions";
import { initials } from "@/lib/format";
import "@/styles/screens/departments.css";

/* Departments admin. Ported from the Orbit prototype: two states — an empty
 * state with a "create your first department" CTA, and a master-detail layout
 * (left list of departments, right detail with a members table). Real data
 * drives which state shows; the prototype's demo state-toggle is dropped. */

const COLORS = [
  "var(--blue-500)",
  "var(--indigo-500)",
  "var(--amber-500)",
  "var(--green-600)",
  "var(--red-500)",
  "var(--slate-500)",
];
const ICONS = ["code-xml", "palette", "megaphone", "scale", "shield", "server", "building-2", "briefcase"];

function DepartmentsAdminPage() {
  const { data: departments, isLoading } = useDepartments();
  const { data: profiles } = useProfiles();
  const { data: org } = useOrg();
  const { data: deptRoles = [] } = useDeptRoles();
  const { canManageDepartments } = usePermissions();

  const createDept = useCreateDepartment();
  const addMember = useAddDepartmentMember();
  const removeMember = useRemoveDepartmentMember();
  const updateMemberRole = useUpdateDeptMemberRole();

  const depts = departments ?? [];
  const empty = !isLoading && depts.length === 0;

  const [selId, setSelId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Keep a valid selection: default to first dept, fix it if the current
  // selection disappears (e.g. after a refetch).
  useEffect(() => {
    if (depts.length === 0) return;
    if (!selId || !depts.find((d) => d.id === selId)) setSelId(depts[0].id);
  }, [depts, selId]);

  const selected = depts.find((d) => d.id === selId) ?? null;

  // Close modal on Escape.
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  return (
    <>
      <header className="topbar scr-departments">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              fontSize: "var(--t-h2)",
              fontWeight: "var(--w-bold)",
              letterSpacing: "-0.02em",
              color: "var(--fg)",
            }}
          >
            Departments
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
        {!empty && canManageDepartments && (
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Icon name="plus" />
            New department
          </button>
        )}
        <TopbarAvatar />
      </header>

      {empty ? (
        <EmptyState onNew={() => setModalOpen(true)} />
      ) : (
        <div className="dadmin scr-departments">
          <div className="dadmin-list">
            <div className="dl-top">
              <span className="t">All departments</span>
              <span className="n">{isLoading ? "—" : `${depts.length} total`}</span>
            </div>
            <div className="dl-rows">
              {isLoading ? (
                <div style={{ padding: 12, color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                  Loading departments…
                </div>
              ) : (
                depts.map((d) => (
                  <DeptRow key={d.id} dept={d} selected={d.id === selId} onSelect={() => setSelId(d.id)} />
                ))
              )}
            </div>
          </div>
          <div className="dadmin-detail">
            {selected && (
              <DeptDetail
                dept={selected}
                profiles={profiles ?? []}
                roles={deptRoles}
                canManage={canManageDepartments}
                orgId={org?.id ?? ""}
                onAddMember={(profileId, deptRoleId) =>
                  org?.id &&
                  addMember.mutate({
                    orgId: org.id,
                    departmentId: selected.id,
                    profileId,
                    deptRoleId,
                  })
                }
                onRoleChange={(memberId, deptRoleId) =>
                  updateMemberRole.mutate({
                    departmentId: selected.id,
                    memberId,
                    deptRoleId,
                  })
                }
                onRemoveMember={(memberId) =>
                  removeMember.mutate({ departmentId: selected.id, memberId })
                }
              />
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <CreateModal
          profiles={profiles ?? []}
          onClose={() => setModalOpen(false)}
          onCreate={async ({ name, description, icon, color, ownerProfileId }) => {
            if (!org?.id) return;
            const created = await createDept.mutateAsync({
              orgId: org.id,
              name,
              description,
              icon,
              color,
            });
            // If an owner was chosen, attach them as the department owner.
            if (created?.id && ownerProfileId) {
              await addMember.mutateAsync({
                orgId: org.id,
                departmentId: created.id,
                profileId: ownerProfileId,
                role: "owner",
              });
            }
            if (created?.id) setSelId(created.id);
            setModalOpen(false);
          }}
          pending={createDept.isPending}
        />
      )}
    </>
  );
}

/* ----------------------------- empty state ----------------------------- */

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="dempty scr-departments">
      <div className="dempty-card">
        <span className="dempty-art">
          <Icon name="building-2" />
        </span>
        <h2>No departments yet</h2>
        <p>
          Departments are the org units work flows through — work is created in one, handed off to the next,
          and gated for approval between them. Create your first to start routing work.
        </p>
        <div className="examples">
          <span className="ex">
            <span className="sw" style={{ background: "var(--blue-500)" }}></span>Engineering
          </span>
          <span className="ex">
            <span className="sw" style={{ background: "var(--indigo-500)" }}></span>Design
          </span>
          <span className="ex">
            <span className="sw" style={{ background: "var(--amber-500)" }}></span>Marketing
          </span>
          <span className="ex">
            <span className="sw" style={{ background: "var(--red-500)" }}></span>Legal
          </span>
        </div>
        <button className="btn btn-primary lg" onClick={onNew}>
          <Icon name="plus" />
          Create your first department
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ list row ------------------------------- */

type Dept = ReturnType<typeof useDepartments>["data"] extends (infer T)[] | undefined ? T : never;

function Avatar({
  profile,
  cls = "sm",
}: {
  profile: { full_name?: string | null; email?: string | null; avatar_color?: string | null } | null;
  cls?: string;
}) {
  return (
    <span className={`avatar ${cls}`} style={{ background: profile?.avatar_color ?? "var(--slate-500)" }}>
      {initials(profile?.full_name, profile?.email)}
    </span>
  );
}

function DeptRow({ dept, selected, onSelect }: { dept: Dept; selected: boolean; onSelect: () => void }) {
  const count = dept.memberCount;
  return (
    <div className={`drow ${selected ? "sel" : ""}`} onClick={onSelect}>
      <span className="tile" style={{ background: dept.color }}>
        <Icon name={dept.icon} />
      </span>
      <div className="body">
        <div className="nm">{dept.name}</div>
        <div className="meta">
          <span>
            {count} member{count === 1 ? "" : "s"}
          </span>
          {dept.owner ? (
            <span className="own">
              · <Avatar profile={dept.owner} cls="xs" /> {(dept.owner.full_name ?? "").split(" ")[0]}
            </span>
          ) : (
            "· no owner"
          )}
        </div>
      </div>
      <span className="chev">
        <Icon name="chevron-right" />
      </span>
    </div>
  );
}

/* ------------------------------- detail -------------------------------- */

function DeptDetail({
  dept,
  profiles,
  roles,
  canManage,
  onAddMember,
  onRoleChange,
  onRemoveMember,
}: {
  dept: Dept;
  profiles: { id: string; full_name?: string | null; email?: string | null; avatar_color?: string | null }[];
  roles: { id: string; name: string; slug: string | null }[];
  canManage: boolean;
  orgId: string;
  onAddMember: (profileId: string, deptRoleId: string) => void;
  onRoleChange: (memberId: string, deptRoleId: string) => void;
  onRemoveMember: (memberId: string) => void;
}) {
  const inDept = useMemo(() => new Set(dept.members.map((m) => m.profile_id)), [dept.members]);
  const addable = profiles.filter((p) => !inDept.has(p.id));
  const defaultRoleId = roles.find((r) => r.slug === "member")?.id ?? roles[0]?.id ?? "";

  const [addProfileId, setAddProfileId] = useState("");
  const [addRoleId, setAddRoleId] = useState(defaultRoleId);

  // Reset the add-member picker when switching departments or after the
  // current candidate gets added.
  useEffect(() => {
    setAddProfileId(addable[0]?.id ?? "");
    setAddRoleId(defaultRoleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dept.id, addable.length, defaultRoleId]);

  return (
    <>
      <div className="dd-head">
        <span className="tile" style={{ background: dept.color }}>
          <Icon name={dept.icon} />
        </span>
        <div>
          <div className="nm">{dept.name}</div>
          <div className="desc">{dept.description || "No description."}</div>
        </div>
        <div className="acts">
          <button className="btn btn-secondary">
            <Icon name="pencil" />
            Edit
          </button>
        </div>
      </div>
      <div className="dd-body">
        <div className="dd-stats">
          <div className="dd-stat">
            <div className="k">Members</div>
            <div className="v">{dept.memberCount}</div>
          </div>
          <div className="dd-stat">
            <div className="k">Owner</div>
            <div
              className="v"
              style={{ fontSize: "var(--t-h3)", display: "flex", alignItems: "center", gap: 8 }}
            >
              {dept.owner ? (
                <>
                  <Avatar profile={dept.owner} cls="sm" />
                  {dept.owner.full_name}
                </>
              ) : (
                "—"
              )}
            </div>
          </div>
        </div>

        <div className="sec-h">
          <div className="t">Members</div>
        </div>

        <div className="mtable">
          <div className="mt-head">
            <span>Name</span>
            <span>Email</span>
            <span>Role</span>
            <span></span>
          </div>

          {dept.members.map((m) => (
            <div className="mt-row" key={m.id}>
              <div className="mt-who">
                <Avatar profile={m.profile} cls="sm" />
                <span className="nm">{m.profile?.full_name ?? m.profile?.email ?? "Unknown"}</span>
              </div>
              <div className="mt-email">{m.profile?.email ?? ""}</div>
              <div>
                <select
                  className="role-select"
                  value={m.dept_role_id ?? roles.find((r) => r.slug === m.dept_role)?.id ?? ""}
                  disabled={!canManage}
                  onChange={(e) => onRoleChange(m.id, e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="mt-rm"
                title="Remove from department"
                aria-label="Remove from department"
                onClick={() => onRemoveMember(m.id)}
              >
                <Icon name="x" />
              </button>
            </div>
          ))}

          <div className="addmem">
            <div className="sel-wrap">
              <select
                value={addProfileId}
                onChange={(e) => setAddProfileId(e.target.value)}
                disabled={addable.length === 0}
              >
                {addable.length ? (
                  addable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} · {p.email}
                    </option>
                  ))
                ) : (
                  <option value="">All org users are already members</option>
                )}
              </select>
              <Icon name="search" />
            </div>
            <select
              className="role role-select"
              value={addRoleId}
              onChange={(e) => setAddRoleId(e.target.value)}
              disabled={!canManage}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              className="btn btn-primary"
              disabled={!canManage || addable.length === 0 || !addProfileId || !addRoleId}
              onClick={() => addProfileId && addRoleId && onAddMember(addProfileId, addRoleId)}
            >
              <Icon name="user-plus" />
              Add member
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------------------- create modal ----------------------------- */

function CreateModal({
  profiles,
  onClose,
  onCreate,
  pending,
}: {
  profiles: { id: string; full_name?: string | null }[];
  onClose: () => void;
  onCreate: (v: {
    name: string;
    description: string;
    icon: string;
    color: string;
    ownerProfileId: string;
  }) => void;
  pending: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState(ICONS[0]);
  const [ownerProfileId, setOwnerProfileId] = useState("");

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate({ name: trimmed, description: description.trim(), icon, color, ownerProfileId });
  };

  return (
    <div className="backdrop show scr-departments" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmodal">
        <div className="cm-head">
          <span className="t">Create department</span>
          <button className="close" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="cm-body">
          <div className="fieldc">
            <label htmlFor="cm-name">Department name</label>
            <input
              className="inp"
              id="cm-name"
              placeholder="e.g. Engineering"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
            />
          </div>
          <div className="fieldc">
            <label>
              Appearance <span className="opt">· optional</span>
            </label>
            <div className="iconrow">
              <div className="pk2">
                <span className="pl">Color</span>
                <div className="swatches2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      className={`sw2 ${c === color ? "sel" : ""}`}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                    ></button>
                  ))}
                </div>
              </div>
              <div className="pk2">
                <span className="pl">Icon</span>
                <div className="icons2">
                  {ICONS.map((i) => (
                    <button
                      key={i}
                      className={`ic2 ${i === icon ? "sel" : ""}`}
                      onClick={() => setIcon(i)}
                    >
                      <Icon name={i} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="fieldc">
            <label htmlFor="cm-desc">
              Description <span className="opt">· optional</span>
            </label>
            <textarea
              className="ta"
              id="cm-desc"
              placeholder="What does this department do?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            ></textarea>
          </div>
          <div className="fieldc">
            <label htmlFor="cm-owner">
              Owner <span className="opt">· optional</span>
            </label>
            <select
              className="sel2"
              id="cm-owner"
              value={ownerProfileId}
              onChange={(e) => setOwnerProfileId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="cm-foot">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={pending || !name.trim()}>
            <Icon name="check" />
            Create department
          </button>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_layout/departments")({
  component: DepartmentsAdminPage,
  beforeLoad: () => guardOrgPermission("departments.manage"),
})
