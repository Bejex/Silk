import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";
import { SUPABASE_URL, ANON_KEY, SERVICE_KEY } from "./env.mjs";

// Node 20 has no global WebSocket; supabase-js builds a Realtime client eagerly, so supply `ws`.
const CLIENT_OPTS = {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: WebSocket },
};

// Ground-truth oracle: service role bypasses RLS. Use to assert "did the row land with the right values".
let _svc;
export function service() {
  if (!_svc) _svc = createClient(SUPABASE_URL, SERVICE_KEY, CLIENT_OPTS);
  return _svc;
}

// RLS oracle: a real user JWT. Use to assert "can THIS user see / do it" (visibility + negative tests),
// and to drive the few mutations that have no UI affordance (message edit/delete) as that user.
export async function asUser(account) {
  const sb = createClient(SUPABASE_URL, ANON_KEY, CLIENT_OPTS);
  const { error } = await sb.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error) throw new Error(`asUser(${account.key || account.email}) sign-in failed: ${error.message}`);
  return sb;
}

// Raw SQL via service role for assertions table queries can't express (e.g. storage.objects, joins).
// Uses an exec_sql RPC if present; otherwise callers should use .from()/.schema() table queries.
export async function sql(query) {
  const { data, error } = await service().rpc("exec_sql", { query });
  if (error) throw new Error(`sql() failed: ${error.message}`);
  return data;
}
