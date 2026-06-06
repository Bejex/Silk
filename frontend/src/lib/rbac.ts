import { redirect } from "@tanstack/react-router"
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

async function fetchMePermissions(): Promise<{ org_permissions: string[] }> {
  const { data } = await api.get("/me/")
  return data
}

export async function guardOrgPermission(permission: string) {
  const token = localStorage.getItem("access_token")
  if (!token) {
    throw redirect({ to: "/login" })
  }
  try {
    const me = await fetchMePermissions()
    const orgPermissions = new Set<string>(me.org_permissions ?? [])
    if (!orgPermissions.has(permission)) {
      throw redirect({ to: "/" })
    }
  } catch {
    throw redirect({ to: "/" })
  }
}

export async function guardAnyOrgPermission(permissions: string[]) {
  const token = localStorage.getItem("access_token")
  if (!token) {
    throw redirect({ to: "/login" })
  }
  try {
    const me = await fetchMePermissions()
    const orgPermissions = new Set<string>(me.org_permissions ?? [])
    if (!permissions.some((p) => orgPermissions.has(p))) {
      throw redirect({ to: "/" })
    }
  } catch {
    throw redirect({ to: "/" })
  }
}
