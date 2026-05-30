import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

// Singleton browser client (avoids multiple GoTrue instances warning).
let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

export function getSupabaseBrowser() {
  if (!client) {
    client = createBrowserClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
  }
  return client;
}
