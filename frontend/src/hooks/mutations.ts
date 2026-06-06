import { useMutation, useQueryClient } from "@tanstack/react-query"
import silkApi from "@/api/silk"

type NotifType =
  | "handoff"
  | "approved"
  | "rejected"
  | "changes"
  | "assigned"
  | "reassigned"
  | "blocked"
  | "mention"
type NotifChannel = "in_app" | "email"

function useInvalidateTaskTrees() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ["task"] })
    qc.invalidateQueries({ queryKey: ["workstream"] })
    qc.invalidateQueries({ queryKey: ["project"] })
    qc.invalidateQueries({ queryKey: ["projects"] })
    qc.invalidateQueries({ queryKey: ["dept"] })
  }
}

export function useReassignTask() {
  const invalidate = useInvalidateTaskTrees()
  return useMutation({
    mutationFn: (v: { taskId: string; assigneeId: string | null }) =>
      silkApi.updateTask(v.taskId, { assignee_id: v.assigneeId }),
    onSuccess: invalidate,
  })
}

export function useSetTaskStatus() {
  const invalidate = useInvalidateTaskTrees()
  return useMutation({
    mutationFn: (v: {
      taskId: string
      status: "todo" | "doing" | "review" | "done"
      position?: number
    }) =>
      silkApi.updateTask(v.taskId, {
        status: v.status,
        ...(v.position != null ? { position: v.position } : {}),
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateTask() {
  const invalidate = useInvalidateTaskTrees()
  return useMutation({
    mutationFn: (v: { taskId: string; patch: Record<string, unknown> }) =>
      silkApi.updateTask(v.taskId, v.patch),
    onSuccess: invalidate,
  })
}

export function useQuickAddTask() {
  const invalidate = useInvalidateTaskTrees()
  return useMutation({
    mutationFn: (v: {
      orgId: string
      projectId: string
      projectDepartmentId: string
      title: string
      status?: "todo" | "doing" | "review" | "done"
      assigneeId?: string | null
    }) =>
      silkApi.createTask({
        project_id: v.projectId,
        project_department_id: v.projectDepartmentId,
        title: v.title,
        status: v.status ?? "todo",
        assignee_id: v.assigneeId ?? null,
      }),
    onSuccess: invalidate,
  })
}

export function useToggleChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; done: boolean }) =>
      silkApi.updateChecklist(v.id, { done: v.done }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  })
}

export function useAddChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orgId: string; taskId: string; body: string; position: number }) =>
      silkApi.addChecklist(v.taskId, { body: v.body, position: v.position }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  })
}

export function useDeleteChecklistItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => silkApi.deleteChecklist(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  })
}

export function useAddComment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orgId: string; taskId: string; body: string }) =>
      silkApi.addComment(v.taskId, v.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  })
}

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: silkApi.createProject,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  })
}

export function useResolveHandoff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      handoffId: string
      decision: "approve" | "reject" | "changes"
      note?: string
    }) => silkApi.resolveHandoff(v.handoffId, v.decision, v.note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["handoffs"] })
      qc.invalidateQueries({ queryKey: ["project"] })
      qc.invalidateQueries({ queryKey: ["projects"] })
      qc.invalidateQueries({ queryKey: ["workstream"] })
      qc.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

export function useInviteUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      email: string
      orgRole?: "shareholder" | "admin" | "member"
      orgRoleId?: string
      deptIds?: string[]
    }) =>
      silkApi.inviteUser({
        email: v.email,
        ...(v.orgRoleId
          ? { org_role_id: v.orgRoleId }
          : { org_role: v.orgRole ?? "member" }),
        dept_ids: v.deptIds ?? [],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profiles"] })
      qc.invalidateQueries({ queryKey: ["departments"] })
      qc.invalidateQueries({ queryKey: ["me"] })
    },
  })
}

export function useUpdateOrgUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      userId: string
      orgRoleId?: string
      userStatus?: "active" | "invited" | "disabled"
    }) =>
      silkApi.updateOrgUser(v.userId, {
        ...(v.orgRoleId ? { org_role_id: v.orgRoleId } : {}),
        ...(v.userStatus ? { user_status: v.userStatus } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profiles"] })
      qc.invalidateQueries({ queryKey: ["me"] })
    },
  })
}

export function useCreateOrgRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { name: string; description?: string; permissions: string[] }) =>
      silkApi.createOrgRole(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orgRoles"] }),
  })
}

export function useUpdateOrgRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      roleId: string
      name?: string
      description?: string
      permissions?: string[]
    }) =>
      silkApi.updateOrgRole(v.roleId, {
        ...(v.name != null ? { name: v.name } : {}),
        ...(v.description != null ? { description: v.description } : {}),
        ...(v.permissions != null ? { permissions: v.permissions } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orgRoles"] })
      qc.invalidateQueries({ queryKey: ["me"] })
    },
  })
}

export function useDeleteOrgRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (roleId: string) => silkApi.deleteOrgRole(roleId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orgRoles"] }),
  })
}

export function useCreateDeptRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { name: string; description?: string; permissions: string[] }) =>
      silkApi.createDeptRole(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["deptRoles"] }),
  })
}

export function useUpdateDeptRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      roleId: string
      name?: string
      description?: string
      permissions?: string[]
    }) =>
      silkApi.updateDeptRole(v.roleId, {
        ...(v.name != null ? { name: v.name } : {}),
        ...(v.description != null ? { description: v.description } : {}),
        ...(v.permissions != null ? { permissions: v.permissions } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deptRoles"] })
      qc.invalidateQueries({ queryKey: ["me"] })
    },
  })
}

export function useDeleteDeptRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (roleId: string) => silkApi.deleteDeptRole(roleId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["deptRoles"] }),
  })
}

export function useUpdateDeptMemberRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { departmentId: string; memberId: string; deptRoleId: string }) =>
      silkApi.updateDeptMemberRole(v.departmentId, v.memberId, {
        dept_role_id: v.deptRoleId,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  })
}

export function useCompleteSetup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: silkApi.completeSetup,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  })
}

export function useCreateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      orgId: string
      name: string
      description?: string
      icon: string
      color: string
    }) =>
      silkApi.createDepartment({
        name: v.name,
        description: v.description,
        icon: v.icon,
        color: v.color,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  })
}

export function useAddDepartmentMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      orgId: string
      departmentId: string
      profileId: string
      role?: "owner" | "pm" | "member"
      deptRoleId?: string
    }) =>
      silkApi.addDeptMember(v.departmentId, {
        user_id: v.profileId,
        ...(v.deptRoleId
          ? { dept_role_id: v.deptRoleId }
          : { dept_role: v.role ?? "member" }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  })
}

export function useRemoveDepartmentMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { departmentId: string; memberId: string }) =>
      silkApi.removeDeptMember(v.departmentId, v.memberId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  })
}

export function useUploadOrgLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orgId: string; file: File }) => silkApi.uploadLogo(v.file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  })
}

export function useRemoveOrgLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => silkApi.removeLogo(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  })
}

export function useUpdateOrgPolicies() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orgId: string; policies: Record<string, boolean> }) =>
      silkApi.updatePolicies(v.policies),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  })
}

export function useMarkNotificationRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: silkApi.markNotifRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  })
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: silkApi.markAllNotifRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  })
}

export function useSetNotificationPref() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      orgId: string
      type: NotifType
      channel: NotifChannel
      enabled: boolean
    }) => silkApi.setNotifPref({ type: v.type, channel: v.channel, enabled: v.enabled }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notificationPrefs"] }),
  })
}

export function useSetNotificationPause() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { orgId: string; paused: boolean; snoozeUntil: string | null }) =>
      silkApi.setNotifPause({ paused: v.paused, snooze_until: v.snoozeUntil }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notificationPrefs"] }),
  })
}

export function useCreateHandoff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      orgId: string
      fromDepartmentId: string
      toDepartmentId: string
      kind: "handoff" | "approval"
      title: string
      note?: string | null
      targetTaskId?: string | null
      projectId?: string | null
    }) =>
      silkApi.createHandoff({
        from_department_id: v.fromDepartmentId,
        to_department_id: v.toDepartmentId,
        kind: v.kind,
        title: v.title,
        note: v.note,
        target_task_id: v.targetTaskId,
        project_id: v.projectId,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["handoffs"] })
      qc.invalidateQueries({ queryKey: ["notifications"] })
      qc.invalidateQueries({ queryKey: ["projects"] })
    },
  })
}

export function useActOnNotification() {
  const resolve = useResolveHandoff()
  const markRead = useMarkNotificationRead()
  return (
    n: { id: string; scope: string | null; scope_id: string | null },
    act: "accept" | "decline",
  ) => {
    if (n.scope === "handoff" && n.scope_id) {
      resolve.mutate(
        { handoffId: n.scope_id, decision: act === "accept" ? "approve" : "reject" },
        { onSuccess: () => markRead.mutate(n.id) },
      )
      return
    }
    markRead.mutate(n.id)
  }
}
