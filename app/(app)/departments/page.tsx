"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useDepartments, useProfiles, useOrg, useMe } from "@/hooks/queries";
import {
  useCreateDepartment,
  useAddDepartmentMember,
  useRemoveDepartmentMember,
  useStartOrCreateDm,
  useUpdateProfilePhone,
} from "@/hooks/mutations";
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

// dept_role (db) -> label shown in the role selects.
const ROLE_LABEL: Record<string, string> = { owner: "Owner", pm: "PM", member: "Member" };
const ROLE_OPTIONS: { value: "owner" | "pm" | "member"; label: string }[] = [
  { value: "owner", label: "Owner" },
  { value: "pm", label: "PM" },
  { value: "member", label: "Member" },
];

export default function DepartmentsAdminPage() {
  const { data: departments, isLoading } = useDepartments();
  const { data: profiles } = useProfiles();
  const { data: org } = useOrg();

  // Who can modify what. Members are read-only. A department boss (Owner/PM)
  // can modify only their own department. Shareholders and Admins can modify
  // any department and create/delete departments.
  const me = useMe().data ?? null;
  const isAdmin = me?.profile.org_role === "admin";
  const isShareholder = me?.profile.org_role === "shareholder";
  const canCreateDept = isAdmin || isShareholder;
  const isDeptBoss = (deptId: string) =>
    (me?.memberships ?? []).some(
      (m) => m.department_id === deptId && (m.dept_role === "owner" || m.dept_role === "pm"),
    );

  const createDept = useCreateDepartment();
  const addMember = useAddDepartmentMember();
  const removeMember = useRemoveDepartmentMember();
  const router = useRouter();
  const startDm = useStartOrCreateDm();
  const updatePhone = useUpdateProfilePhone();
  const myProfileId = me?.profile.id ?? null;

  async function handleMessage(profileId: string) {
    try {
      const id = await startDm.mutateAsync({ profileIds: [profileId] });
      router.push(`/messages/${id}`);
    } catch {
      /* surfaced by the global MutationCache */
    }
  }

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
        {!empty && canCreateDept && (
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Icon name="plus" />
            New department
          </button>
        )}
        <span className="avatar sm" style={{ background: "var(--indigo-500)" }}>
          DK
        </span>
      </header>

      {empty ? (
        <EmptyState onNew={() => setModalOpen(true)} canCreate={canCreateDept} />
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
                orgId={org?.id ?? ""}
                canModify={isAdmin || isShareholder || isDeptBoss(selected.id)}
                onAddMember={(profileId, role) =>
                  org?.id &&
                  addMember.mutate({ orgId: org.id, departmentId: selected.id, profileId, role })
                }
                onRemoveMember={(memberId) => removeMember.mutate(memberId)}
                myProfileId={myProfileId}
                canEditAnyPhone={isAdmin}
                onMessage={handleMessage}
                onUpdatePhone={(profileId, phone) => updatePhone.mutate({ profileId, phone })}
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

function EmptyState({ onNew, canCreate }: { onNew: () => void; canCreate: boolean }) {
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
        {canCreate && (
          <button className="btn btn-primary lg" onClick={onNew}>
            <Icon name="plus" />
            Create your first department
          </button>
        )}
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

function PhoneCell({
  phone,
  editable,
  onSave,
}: {
  phone: string | null;
  editable: boolean;
  onSave: (phone: string | null) => void;
}) {
  const [draft, setDraft] = useState(phone ?? "");
  useEffect(() => {
    setDraft(phone ?? "");
  }, [phone]);
  if (!editable) {
    return phone ? (
      <span className="ph">{phone}</span>
    ) : (
      <span className="ph muted">—</span>
    );
  }
  const commit = () => {
    const next = draft.trim();
    if (next === (phone ?? "")) return;
    onSave(next ? next : null);
  };
  return (
    <input
      className="ph-input"
      type="tel"
      value={draft}
      placeholder="Add phone…"
      aria-label="Phone number"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          (e.target as HTMLInputElement).blur();
        } else if (e.key === "Escape") {
          setDraft(phone ?? "");
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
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
  canModify,
  onAddMember,
  onRemoveMember,
  myProfileId,
  canEditAnyPhone,
  onMessage,
  onUpdatePhone,
}: {
  dept: Dept;
  profiles: { id: string; full_name?: string | null; email?: string | null; avatar_color?: string | null }[];
  orgId: string;
  canModify: boolean;
  onAddMember: (profileId: string, role: "owner" | "pm" | "member") => void;
  onRemoveMember: (memberId: string) => void;
  myProfileId: string | null;
  canEditAnyPhone: boolean;
  onMessage: (profileId: string) => void;
  onUpdatePhone: (profileId: string, phone: string | null) => void;
}) {
  const inDept = useMemo(() => new Set(dept.members.map((m) => m.profile_id)), [dept.members]);
  const addable = profiles.filter((p) => !inDept.has(p.id));

  const [addProfileId, setAddProfileId] = useState("");
  const [addRole, setAddRole] = useState<"owner" | "pm" | "member">("member");

  // Reset the add-member picker when switching departments or after the
  // current candidate gets added.
  useEffect(() => {
    setAddProfileId(addable[0]?.id ?? "");
    setAddRole("member");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dept.id, addable.length]);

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
          {canModify && (
            <button className="btn btn-secondary">
              <Icon name="pencil" />
              Edit
            </button>
          )}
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
            <span>Phone</span>
            <span>Role</span>
            <span></span>
          </div>

          {dept.members.map((m) => {
            const isSelf = m.profile_id === myProfileId;
            const canEditPhone = canEditAnyPhone || isSelf;
            return (
              <div className="mt-row" key={m.id}>
                <div className="mt-who">
                  <Avatar profile={m.profile} cls="sm" />
                  <span className="nm">{m.profile?.full_name ?? "Unknown"}</span>
                </div>
                <div className="mt-email">{m.profile?.email ?? ""}</div>
                <div className="mt-phone">
                  <PhoneCell
                    phone={(m.profile as { phone?: string | null } | null)?.phone ?? null}
                    editable={canEditPhone}
                    onSave={(v) => onUpdatePhone(m.profile_id, v)}
                  />
                </div>
                <div>
                  <select className="role-select" value={m.dept_role} disabled>
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {ROLE_LABEL[r.value] ?? r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-acts">
                  {!isSelf && (
                    <button
                      className="mt-msg"
                      title="Message"
                      aria-label={`Message ${m.profile?.full_name ?? "member"}`}
                      onClick={() => onMessage(m.profile_id)}
                    >
                      <Icon name="message-circle" />
                    </button>
                  )}
                  {canModify && (
                    <button
                      className="mt-rm"
                      title="Remove from department"
                      aria-label="Remove from department"
                      onClick={() => onRemoveMember(m.id)}
                    >
                      <Icon name="x" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {canModify && (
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
                value={addRole}
                onChange={(e) => setAddRole(e.target.value as "owner" | "pm" | "member")}
              >
                <option value="member">Member</option>
                <option value="pm">PM</option>
                <option value="owner">Owner</option>
              </select>
              <button
                className="btn btn-primary"
                disabled={addable.length === 0 || !addProfileId}
                onClick={() => addProfileId && onAddMember(addProfileId, addRole)}
              >
                <Icon name="user-plus" />
                Add member
              </button>
            </div>
          )}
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
