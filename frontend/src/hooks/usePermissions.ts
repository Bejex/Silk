import { useMemo } from "react"

import { useMe } from "@/hooks/queries"

type DeptMembership = {
  department_id: string
  dept_permissions?: string[]
}

export function usePermissions() {
  const { data } = useMe()

  const profile = data?.profile ?? null
  const orgPermissions = data?.orgPermissions ?? []
  const memberships = (data?.memberships ?? []) as DeptMembership[]

  const orgSet = useMemo(() => new Set(orgPermissions), [orgPermissions])
  const deptMap = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const m of memberships) {
      map.set(m.department_id, new Set(m.dept_permissions ?? []))
    }
    return map
  }, [memberships])

  const can = (permission: string) => {
    if (!profile) return false
    if (profile.org_role === "admin") return true
    return orgSet.has(permission)
  }

  const canDept = (departmentId: string, permission: string) => {
    if (!profile) return false
    if (profile.org_role === "admin") return true
    return deptMap.get(departmentId)?.has(permission) ?? false
  }

  const canCreateProject = can("projects.create")
  const canCreateHandoff = can("handoffs.view_all") || memberships.some((m) => canDept(m.department_id, "handoffs.create"))
  const canManageUsers = can("users.manage")
  const canManageRoles = can("roles.manage")
  const canManageDepartments = can("departments.manage")
  const manageDeptId = memberships.find((m) => canDept(m.department_id, "dept.manage"))?.department_id ?? null

  return {
    profile,
    orgPermissions,
    memberships,
    can,
    canDept,
    canCreateProject,
    canCreateHandoff,
    canManageUsers,
    canManageRoles,
    canManageDepartments,
    manageDeptId,
  }
}
