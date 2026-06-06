import axios from "axios"

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api/v1`,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const silkApi = {
  me: () => api.get("/me/").then((r) => r.data),
  org: () => api.get("/organization/").then((r) => r.data),
  updateOrg: (data: Record<string, unknown>) =>
    api.patch("/organization/", data).then((r) => r.data),
  completeSetup: () => api.post("/organization/complete-setup").then((r) => r.data),
  updatePolicies: (policies: Record<string, boolean>) =>
    api.patch("/organization/policies", { policies }).then((r) => r.data),
  uploadLogo: (file: File) => {
    const form = new FormData()
    form.append("file", file)
    return api.post("/organization/logo", form).then((r) => r.data)
  },
  removeLogo: () => api.delete("/organization/logo").then((r) => r.data),

  users: () => api.get("/users/").then((r) => r.data),
  orgUsers: () => api.get("/organization/users").then((r) => r.data),
  updateOrgUser: (userId: string, data: Record<string, unknown>) =>
    api.patch(`/organization/users/${userId}`, data).then((r) => r.data),
  inviteUser: (data: Record<string, unknown>) =>
    api.post("/users/invite", data).then((r) => r.data),

  permissionCatalog: () => api.get("/roles/permissions").then((r) => r.data),
  orgRoles: () => api.get("/roles/org").then((r) => r.data),
  createOrgRole: (data: Record<string, unknown>) =>
    api.post("/roles/org", data).then((r) => r.data),
  updateOrgRole: (roleId: string, data: Record<string, unknown>) =>
    api.patch(`/roles/org/${roleId}`, data).then((r) => r.data),
  deleteOrgRole: (roleId: string) =>
    api.delete(`/roles/org/${roleId}`).then((r) => r.data),
  deptRoles: () => api.get("/roles/dept").then((r) => r.data),
  createDeptRole: (data: Record<string, unknown>) =>
    api.post("/roles/dept", data).then((r) => r.data),
  updateDeptRole: (roleId: string, data: Record<string, unknown>) =>
    api.patch(`/roles/dept/${roleId}`, data).then((r) => r.data),
  deleteDeptRole: (roleId: string) =>
    api.delete(`/roles/dept/${roleId}`).then((r) => r.data),

  departments: () => api.get("/departments/").then((r) => r.data),
  createDepartment: (data: Record<string, unknown>) =>
    api.post("/departments/", data).then((r) => r.data),
  deptManage: (id: string) => api.get(`/departments/${id}/manage`).then((r) => r.data),
  deptTasks: (id: string) => api.get(`/departments/${id}/tasks`).then((r) => r.data),
  addDeptMember: (deptId: string, data: Record<string, unknown>) =>
    api.post(`/departments/${deptId}/members`, data).then((r) => r.data),
  updateDeptMemberRole: (deptId: string, memberId: string, data: Record<string, unknown>) =>
    api.patch(`/departments/${deptId}/members/${memberId}`, data).then((r) => r.data),
  removeDeptMember: (deptId: string, memberId: string) =>
    api.delete(`/departments/${deptId}/members/${memberId}`).then((r) => r.data),

  projectsDashboard: () => api.get("/projects/dashboard").then((r) => r.data),
  project: (key: string) => api.get(`/projects/by-key/${key}`).then((r) => r.data),
  createProject: (payload: Record<string, unknown>) =>
    api.post("/projects/", payload).then((r) => r.data),
  updateProject: (id: string, data: Record<string, unknown>) =>
    api.patch(`/projects/${id}`, data).then((r) => r.data),

  workstreamTasks: (pdId: string) =>
    api.get(`/tasks/workstream/${pdId}`).then((r) => r.data),
  task: (key: string) => api.get(`/tasks/by-key/${key}`).then((r) => r.data),
  createTask: (data: Record<string, unknown>) =>
    api.post("/tasks/", data).then((r) => r.data),
  updateTask: (id: string, data: Record<string, unknown>) =>
    api.patch(`/tasks/${id}`, data).then((r) => r.data),
  addChecklist: (taskId: string, data: Record<string, unknown>) =>
    api.post(`/tasks/${taskId}/checklist`, data).then((r) => r.data),
  updateChecklist: (itemId: string, data: Record<string, unknown>) =>
    api.patch(`/tasks/checklist/${itemId}`, data).then((r) => r.data),
  deleteChecklist: (itemId: string) =>
    api.delete(`/tasks/checklist/${itemId}`).then((r) => r.data),
  addComment: (taskId: string, body: string) =>
    api.post(`/tasks/${taskId}/comments`, { body }).then((r) => r.data),
  composerTasks: () => api.get("/tasks/composer/list").then((r) => r.data),

  handoffs: () => api.get("/handoffs/").then((r) => r.data),
  createHandoff: (data: Record<string, unknown>) =>
    api.post("/handoffs/", data).then((r) => r.data),
  resolveHandoff: (id: string, decision: string, note?: string) =>
    api
      .post(`/handoffs/${id}/resolve`, { decision, note: note ?? "" })
      .then((r) => r.data),

  notifications: () => api.get("/notifications/").then((r) => r.data),
  markNotifRead: (id: string) =>
    api.post(`/notifications/${id}/read`).then((r) => r.data),
  markAllNotifRead: () => api.post("/notifications/read-all").then((r) => r.data),
  actOnNotif: (id: string, action: string) =>
    api.post(`/notifications/${id}/act/${action}`).then((r) => r.data),
  notifPrefs: () => api.get("/notifications/preferences").then((r) => r.data),
  setNotifPref: (data: Record<string, unknown>) =>
    api.put("/notifications/preferences", data).then((r) => r.data),
  setNotifPause: (data: Record<string, unknown>) =>
    api.put("/notifications/preferences/pause", data).then((r) => r.data),

  search: (q: string) =>
    api.get("/search/", { params: { q } }).then((r) => r.data),

  runSetup: (data: Record<string, unknown>) =>
    api.post("/setup/", data).then((r) => r.data),
}

export default silkApi
