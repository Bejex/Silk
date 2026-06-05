-- 31_conversation_creator_can_read.sql
-- BUGFIX for 25_chat_rls.sql. can_read_conversation()'s dm/group branch required the caller
-- to be a conversation_member. But when the client creates a DM/group it does
-- INSERT ... RETURNING (PostgREST `.insert().select()`), and the membership rows are inserted
-- in a SEPARATE, later request — so at RETURNING time the creator is not yet a member and the
-- SELECT policy blocks the returned row, surfacing as "new row violates row-level security
-- policy". This broke DM/group creation (useStartOrCreateDm) AND reading back the just-inserted
-- conversation_member rows. Fix: the conversation's creator can always read it. This cascades
-- correctly because conversation_select / conversation_member_select / message_select all
-- delegate to can_read_conversation(), so the creator can read the conversation, its member
-- rows, and its messages immediately after creation. Channels are unaffected (their branch is
-- project/department based; channel created_by is the auto-provisioner, not a chat participant).

-- Postgres (runs):
create or replace function public.can_read_conversation(c uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation conv
    where conv.id = c
      and (
        case conv.kind
          when 'channel_project'    then public.is_admin_or_shareholder()
                                         or public.can_read_project(conv.project_id)
          when 'channel_department' then public.is_admin_or_shareholder()
                                         or public.is_dept_member(conv.department_id)
          else public.is_conversation_member(c)
               or conv.created_by = public.current_profile_id()   -- creator can always read
        end
      )
  )
$$;

-- create or replace preserves grants, but re-issue for clarity/safety.
revoke all on function public.can_read_conversation(uuid) from public, anon;
grant execute on function public.can_read_conversation(uuid) to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — RLS helper, Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore the 25_chat_rls.sql version without the `conv.created_by = current_profile_id()`
   -- clause in the dm/group branch. */
