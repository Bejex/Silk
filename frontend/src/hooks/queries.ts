import { useQuery } from "@tanstack/react-query"
import silkApi from "@/api/silk"
import type { NotifItem } from "@/components/NotificationRow"
import type { Tables } from "@/lib/database.types"
import { qk } from "@/lib/keys"

type TaskRow = Tables<"task">

export type SilkProfile = {
  id: string
  email: string
  full_name: string | null
  avatar_color: string
  org_role: string
  org_role_id?: string
  org_role_name?: string | null
  user_status?: string
  status?: string
  created_at?: string
  last_seen_at?: string | null
}

export type DeptMember = {
  id: string
  profile_id: string
  dept_role: string
  dept_role_id?: string
  dept_role_name?: string | null
  profile: SilkProfile | null
  user_id?: string
}

export type Department = {
  id: string
  name: string
  slug: string
  color: string
  icon: string
  description?: string | null
  members: DeptMember[]
  memberCount: number
  owner: SilkProfile | null
}

export type ProjectSummary = {
  id: string
  key: string
  name: string
  health: string
  target_date?: string | null
  progress?: number
  bottleneck?: { name: string } | null
  departments?: { id: string; name: string; color: string }[]
}

export type DeptTask = {
  id: string
  key: string
  title: string
  status: string
  priority: string
  due_date?: string | null
  assignee_id?: string | null
  project_id: string
  locked?: boolean
}

export type HandoffMessage = {
  id: string
  body: string
  author_id?: string | null
  created_at?: string
  is_system?: boolean
  system_kind?: string
}

export type HandoffRow = {
  id: string
  title: string
  status: string
  kind: string
  from_department_id: string
  to_department_id: string
  created_at: string
  note?: string | null
  fromDept?: { name: string; color?: string } | null
  toDept?: { name: string; color?: string } | null
  project?: { name: string; key?: string; id?: string } | null
  created_by?: string
  messages: HandoffMessage[]
}

export type MeMembership = {
  department_id: string
  dept_role: string
  dept_role_id?: string
  dept_role_name?: string | null
  dept_permissions?: string[]
  profile_id: string
}

export type RoleRow = {
  id: string
  name: string
  slug: string | null
  description: string | null
  is_system: boolean
  permissions: string[]
}

export type PermissionDef = {
  key: string
  label: string
  description: string
}

function mapUserToProfile(user: Record<string, unknown>): SilkProfile {
  const status = (user.user_status ?? user.status) as string | undefined
  return {
    id: user.id as string,
    email: (user.email as string) ?? "",
    full_name: (user.full_name as string | null) ?? null,
    avatar_color: (user.avatar_color as string) ?? "var(--indigo-500)",
    org_role: (user.org_role as string) ?? "member",
    org_role_id: user.org_role_id as string | undefined,
    org_role_name: (user.org_role_name as string | null) ?? null,
    user_status: user.user_status as string | undefined,
    status,
    created_at: user.created_at as string | undefined,
  }
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<{
      profile: SilkProfile
      memberships: MeMembership[]
      orgPermissions: string[]
    } | null> => {
      const data = await silkApi.me()
      if (!data?.user) return null
      const profile = mapUserToProfile(data.user)
      const memberships = (data.memberships ?? []).map(
        (m: {
          department_id: string
          dept_role: string
          dept_role_id?: string
          dept_role_name?: string | null
          dept_permissions?: string[]
        }) => ({
          department_id: m.department_id,
          dept_role: m.dept_role,
          dept_role_id: m.dept_role_id,
          dept_role_name: m.dept_role_name,
          dept_permissions: m.dept_permissions ?? [],
          profile_id: profile.id,
        }),
      )
      return {
        profile,
        memberships,
        orgPermissions: (data.org_permissions ?? []) as string[],
      }
    },
  })
}

export function useOrg() {
  return useQuery({
    queryKey: qk.org,
    queryFn: silkApi.org,
  })
}

export function useProfiles() {
  return useQuery({
    queryKey: qk.profiles,
    queryFn: async (): Promise<SilkProfile[]> => {
      try {
        const res = await silkApi.orgUsers()
        return (res.data ?? []).map(mapUserToProfile)
      } catch {
        const res = await silkApi.users()
        return (res.data ?? []).map(mapUserToProfile)
      }
    },
  })
}

export function usePermissionCatalog() {
  return useQuery({
    queryKey: ["permissionCatalog"],
    queryFn: async (): Promise<{ org: PermissionDef[]; dept: PermissionDef[] }> =>
      silkApi.permissionCatalog(),
  })
}

export function useOrgRoles() {
  return useQuery({
    queryKey: ["orgRoles"],
    queryFn: async (): Promise<RoleRow[]> => {
      const res = await silkApi.orgRoles()
      return (res.data ?? []) as RoleRow[]
    },
  })
}

export function useDeptRoles() {
  return useQuery({
    queryKey: ["deptRoles"],
    queryFn: async (): Promise<RoleRow[]> => {
      const res = await silkApi.deptRoles()
      return (res.data ?? []) as RoleRow[]
    },
  })
}

export function useDepartments() {
  return useQuery({
    queryKey: qk.departments,
    queryFn: async (): Promise<Department[]> => {
      const res = await silkApi.departments()
      return (res.data ?? []).map((d: Record<string, unknown>) => ({
        id: d.id as string,
        name: d.name as string,
        slug: d.slug as string,
        color: d.color as string,
        icon: (d.icon as string) ?? "building-2",
        description: (d.description as string | null) ?? null,
        members: ((d.members as Record<string, unknown>[]) ?? []).map((m) => ({
          id: m.id as string,
          profile_id: m.user_id as string,
          dept_role: m.dept_role as string,
          dept_role_id: m.dept_role_id as string | undefined,
          dept_role_name: (m.dept_role_name as string | null) ?? null,
          user_id: m.user_id as string,
          profile: m.user ? mapUserToProfile(m.user as Record<string, unknown>) : null,
        })),
        memberCount: (d.member_count as number) ?? (d.members as unknown[])?.length ?? 0,
        owner: (() => {
          const ownerMember = ((d.members as Record<string, unknown>[]) ?? []).find(
            (m) => m.dept_role === "owner",
          )
          return ownerMember?.user
            ? mapUserToProfile(ownerMember.user as Record<string, unknown>)
            : null
        })(),
      }))
    },
  })
}

export function useProjects() {
  return useQuery({
    queryKey: qk.projects,
    queryFn: async () => {
      const data = await silkApi.projectsDashboard()
      const projects = (data.projects ?? []).map((p: Record<string, unknown>) => ({
        id: p.id as string,
        key: p.key as string,
        name: p.name as string,
        health: p.health as string,
        target_date: p.target_date as string | null | undefined,
        progress: p.progress as number | undefined,
        bottleneck: p.bottleneck as ProjectSummary["bottleneck"],
        departments: (p.departments as ProjectSummary["departments"]) ?? [],
        nextGate: p.next_gate
          ? {
              title: (p.next_gate as Record<string, string>).title,
              deptName: (p.next_gate as Record<string, string>).dept_name,
            }
          : null,
      })) as (ProjectSummary & { nextGate: { title: string; deptName: string } | null })[]
      const gateQueue = (data.gate_queue ?? []).map((g: Record<string, unknown>) => ({
        id: g.id as string,
        title: g.title as string,
        projectId: g.project_id as string,
        projectKey: g.project_key as string,
        deptName: g.dept_name as string,
      })) as {
        id: string
        title: string
        projectId: string
        projectKey: string
        deptName: string
      }[]
      return {
        projects,
        gateQueue,
        atRisk: (data.at_risk ?? []) as ProjectSummary[],
      }
    },
  })
}

export type ProjectDepartmentNode = {
  id: string
  status: string
  progress?: number
  open?: number
  is_milestone?: boolean
  milestone_label?: string | null
  stage_index?: number
  parallel_group?: number | null
  department_id?: string | null
  department?: { name: string; color: string; icon?: string } | null
}

export type ProjectFlowData = {
  project: ProjectSummary
  nodes: ProjectDepartmentNode[]
  edges: { id: string; from_pd_id: string; to_pd_id: string; kind: string }[]
}

export function useProject(key: string) {
  return useQuery({
    queryKey: qk.project(key),
    enabled: !!key,
    queryFn: async (): Promise<ProjectFlowData> => silkApi.project(key),
  })
}

export function useWorkstreamTasks(pdId: string) {
  return useQuery({
    queryKey: qk.workstreamTasks(pdId),
    enabled: !!pdId,
    queryFn: async (): Promise<TaskRow[]> => {
      const res = await silkApi.workstreamTasks(pdId)
      return (res.data ?? []) as TaskRow[]
    },
  })
}

export function useTask(key: string) {
  return useQuery({
    queryKey: qk.task(key),
    enabled: !!key,
    queryFn: async () => {
      const data = await silkApi.task(key)
      if (!data) return null
      return {
        task: data.task as TaskRow,
        checklist: (data.checklist ?? []) as Tables<"checklist_item">[],
        comments: (data.comments ?? []) as Tables<"comment">[],
        activity: (data.activity ?? []) as Tables<"activity">[],
        profiles: (data.users ?? []).map(mapUserToProfile),
      }
    },
  })
}

export function useHandoffs() {
  return useQuery({
    queryKey: ["handoffs", "all"],
    queryFn: async (): Promise<HandoffRow[]> => {
      const res = await silkApi.handoffs()
      return (res.data ?? []).map((h: Record<string, unknown>) => ({
        id: h.id as string,
        title: h.title as string,
        status: h.status as string,
        kind: h.kind as string,
        from_department_id: h.from_department_id as string,
        to_department_id: h.to_department_id as string,
        created_at: h.created_at as string,
        note: h.note as string | null | undefined,
        fromDept: h.from_dept as HandoffRow["fromDept"],
        toDept: h.to_dept as HandoffRow["toDept"],
        project: h.project as HandoffRow["project"],
        created_by: h.created_by_id as string | undefined,
        messages: (h.messages as HandoffMessage[] | undefined) ?? [],
      }))
    },
  })
}

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const data = await silkApi.notifications()
      return {
        items: (data.items ?? []) as NotifItem[],
        unreadCount: (data.unread_count ?? 0) as number,
      }
    },
  })
}

export function useNotificationPrefs() {
  return useQuery({
    queryKey: ["notificationPrefs"],
    queryFn: silkApi.notifPrefs,
  })
}

export function useGlobalSearch(query: string) {
  const q = query.trim()
  return useQuery({
    queryKey: ["search", q],
    enabled: q.length >= 1,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await silkApi.search(q)
      return res.data ?? []
    },
  })
}

export function useComposerTasks() {
  return useQuery({
    queryKey: ["composerTasks"],
    queryFn: silkApi.composerTasks,
  })
}

export function useDeptTasks(deptId: string) {
  return useQuery({
    queryKey: qk.deptTasks(deptId),
    enabled: !!deptId,
    queryFn: async (): Promise<{
      tasks: DeptTask[]
      pds: { id: string; project_id: string; status: string }[]
    }> => {
      const data = await silkApi.deptTasks(deptId)
      return {
        tasks: (data.tasks ?? []) as DeptTask[],
        pds: (data.pds ?? []) as { id: string; project_id: string; status: string }[],
      }
    },
  })
}
