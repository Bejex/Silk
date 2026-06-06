import { useEffect, useMemo, useState } from "react"

import { Icon } from "@/components/Icon"
import type { RoleRow } from "@/hooks/queries"

type PermissionDef = { key: string; label: string; description?: string }

export function RoleEditor({
  open,
  level,
  role,
  permissions,
  canEdit,
  pending,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean
  level: "org" | "dept"
  role: RoleRow | null
  permissions: PermissionDef[]
  canEdit: boolean
  pending: boolean
  onClose: () => void
  onSave: (v: { name: string; description: string; permissions: string[] }) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!open) return
    setName(role?.name ?? "")
    setDescription(role?.description ?? "")
    setSelected(new Set(role?.permissions ?? []))
  }, [open, role])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose])

  const title = useMemo(() => {
    const scope = level === "org" ? "Organization role" : "Department role"
    if (!role) return `Create ${scope}`
    if (role.is_system) return `Edit ${scope} permissions`
    return `Edit ${scope}`
  }, [level, role])

  if (!open) return null

  async function submit() {
    if (!canEdit || pending) return
    await onSave({
      name: name.trim(),
      description: description.trim(),
      permissions: Array.from(selected).sort(),
    })
  }

  return (
    <div
      className="backdrop show scr-roles"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="cmodal" onClick={(e) => e.stopPropagation()}>
        <div className="cm-head">
          <span className="t">{title}</span>
          <button className="close" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="cm-body">
          <div className="fieldc">
            <label htmlFor="role-name">Name</label>
            <input
              id="role-name"
              className="inp"
              value={name}
              disabled={!canEdit || !!role?.is_system}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="fieldc">
            <label htmlFor="role-description">Description</label>
            <textarea
              id="role-description"
              className="ta"
              value={description}
              disabled={!canEdit}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="fieldc">
            <label>Permissions</label>
            <div className="perm-list">
              {permissions.map((p) => {
                const checked = selected.has(p.key)
                return (
                  <label key={p.key} className="perm-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canEdit}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev)
                          if (next.has(p.key)) next.delete(p.key)
                          else next.add(p.key)
                          return next
                        })
                      }
                    />
                    <span className="perm-copy">
                      <span className="perm-label">{p.label}</span>
                      <span className="perm-desc">{p.description ?? p.key}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        </div>
        <div className="cm-foot">
          {onDelete && canEdit && (
            <button
              className="btn btn-ghost"
              onClick={() => {
                void onDelete()
              }}
              disabled={pending}
            >
              Delete role
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              void submit()
            }}
            disabled={pending || !canEdit || (!role && !name.trim())}
          >
            {pending ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  )
}
