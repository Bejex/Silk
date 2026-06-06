import { LoginService } from "@/client"
import silkApi from "@/api/silk"

export async function signInWithPassword(email: string, password: string) {
  const token = await LoginService.loginAccessToken({
    formData: { username: email, password },
  })
  localStorage.setItem("access_token", token.access_token)
  return token
}

export async function signOut() {
  localStorage.removeItem("access_token")
}

export async function getSetupRedirect(): Promise<"/setup" | "/"> {
  try {
    const org = await silkApi.org()
    return org && org.setup_complete === false ? "/setup" : "/"
  } catch {
    return "/"
  }
}
