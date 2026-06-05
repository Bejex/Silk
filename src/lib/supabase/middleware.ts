import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

// Refreshes the Supabase session cookie and gates routes: unauthenticated users
// are sent to /login; authenticated users hitting /login are sent home. The
// first-run (`setup_complete=false` -> /setup) redirect is handled client-side
// in the app layout to avoid a DB round-trip on every request.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isLogin = path === "/login";
  // Public routes reachable while logged out. /reset-password must stay open so
  // the forgot-password flow and the emailed recovery link (session is set
  // client-side from the URL hash) are not bounced to /login.
  const isPublic = isLogin || path === "/reset-password";

  const redirectTo = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    const res = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c.name, c.value));
    return res;
  };

  if (!user && !isPublic) return redirectTo("/login");
  if (user && isLogin) return redirectTo("/");

  return supabaseResponse;
}
