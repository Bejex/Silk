-- 21_lockdown_internal_functions.sql
-- Security hardening (Supabase advisor 0028): the trigger-only / internal-helper
-- SECURITY DEFINER functions added in migrations 14/16/18/19/20 were created with
-- Supabase's default privileges (which GRANT EXECUTE to anon + authenticated), and the
-- earlier revokes only targeted `public, authenticated` — never `anon`. So anon could
-- still call them via /rest/v1/rpc (e.g. notif_name(uuid) leaks a profile's display name
-- cross-org, unauthenticated). None of these are meant to be client-callable: they run as
-- the table owner inside triggers / other definer functions. Revoke EXECUTE from every
-- client role. (search_everything / policy_enabled are intentionally left granted to
-- authenticated — they're real client/RLS surfaces and already revoked from anon.)
-- Additive: privilege revokes only.

-- Postgres (runs):
revoke execute on function public.notif_wants_in_app(uuid, public.notification_type) from anon, authenticated, public;
revoke execute on function public.notif_name(uuid)                                   from anon, authenticated, public;
revoke execute on function public.task_activity()                                    from anon, authenticated, public;
revoke execute on function public.handoff_notify_created()                           from anon, authenticated, public;
revoke execute on function public.handoff_notify_resolved()                          from anon, authenticated, public;
revoke execute on function public.comment_notify_mentions()                          from anon, authenticated, public;
revoke execute on function public.notification_guard()                               from anon, authenticated, public;
revoke execute on function public.task_member_reassign_guard()                       from anon, authenticated, public;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — GRANT/REVOKE on functions is Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- These functions never need client EXECUTE; no restore is appropriate. If ever
   -- required for a policy, grant only the specific role (never anon). */
