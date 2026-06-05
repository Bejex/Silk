-- 32_conversation_select_creator_direct.sql
-- Completes the DM/group-creation fix started in 31. The conversation_select policy delegated
-- entirely to can_read_conversation(id), which RE-QUERIES the conversation table by id. During
-- the conversation's own INSERT ... RETURNING (PostgREST `.insert().select()`), the row being
-- inserted is NOT yet visible to that subquery's snapshot, so can_read_conversation() returns
-- false and the RETURNING is blocked — DM/group creation still failed even after migration 31.
-- Fix: reference the NEW row's own `created_by` column DIRECTLY in the policy (no re-query), so
-- the creator can read back the row they're inserting. can_read_conversation() still covers all
-- other readers. (31 remains necessary: it lets the creator read back the member rows + first
-- messages, where the conversation row already exists and IS visible to the function.)

-- Postgres (runs):
drop policy if exists conversation_select on public.conversation;
create policy conversation_select on public.conversation for select to authenticated
  using (
    org_id = public.current_org_id()
    and (
      created_by = public.current_profile_id()   -- creator reads their own row (works on RETURNING)
      or public.can_read_conversation(id)
    )
  );

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — RLS, Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop policy if exists conversation_select on public.conversation;
   create policy conversation_select on public.conversation for select to authenticated
     using (org_id = public.current_org_id() and public.can_read_conversation(id)); */
