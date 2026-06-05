-- 25_chat_rls.sql
-- RLS for the chat tables from 23, plus the message -> notification routing trigger.
-- Visibility model (mirrors PRD §10): a project channel is readable by anyone who can read
-- the project (a member of any of its departments, or governance); a department channel by
-- that department's members (or governance); a DM/group only by its explicit members.
-- Writes are author-stamped and gated by the same read predicate. Channels are NEVER
-- created by clients (the 23 auto-provision triggers own that) — direct conversation
-- inserts are limited to DMs/groups (and admins). The notify trigger mirrors
-- comment_notify_mentions / handoff_notify_created exactly: @[[uuid]] mentions in channels,
-- and a 'message' ping to every other member in DMs/groups, each gated by notif_wants_in_app.

-- Postgres (runs):

-- ---- read helpers (definer -> bypass RLS -> no policy recursion) ----
create or replace function public.can_read_project(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin_or_shareholder()
      or exists (
        select 1 from public.project_department pd
        where pd.project_id = p and public.is_dept_member(pd.department_id)
      )
$$;

create or replace function public.is_conversation_member(c uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation_member cm
    join public.profile pr on pr.id = cm.profile_id
    where cm.conversation_id = c and pr.user_id = auth.uid()
  )
$$;

-- given a conversation id, resolve its row and apply the kind-specific visibility rule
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
               or conv.created_by = public.current_profile_id()  -- creator can always read (see migration 31)
        end
      )
  )
$$;

-- revoke from anon too: Supabase's default privileges grant EXECUTE to anon on new public
-- functions, which `revoke ... from public` does not strip (mirrors 21_lockdown hardening).
revoke all on function public.can_read_project(uuid), public.is_conversation_member(uuid),
  public.can_read_conversation(uuid) from public, anon;
grant execute on function public.can_read_project(uuid), public.is_conversation_member(uuid),
  public.can_read_conversation(uuid) to authenticated;

-- ---- conversation ----
-- creator clause is direct (not via the re-querying helper) so it also passes on
-- INSERT ... RETURNING when the new row isn't yet visible to a subquery (see migration 32).
create policy conversation_select on public.conversation for select to authenticated
  using (
    org_id = public.current_org_id()
    and (created_by = public.current_profile_id() or public.can_read_conversation(id))
  );
-- channels are created only by the auto-provision triggers (or an admin); clients may
-- create the dm/group surfaces they own.
create policy conversation_insert on public.conversation for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and created_by = public.current_profile_id()
    and (kind in ('dm','group') or public.is_admin())
  );

-- ---- conversation_member ----
create policy conversation_member_select on public.conversation_member for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_conversation(conversation_id));
-- Membership writes are deliberately narrow (a blanket self-add would let any user join —
-- and thereby read — any DM/group by id). Allowed: (a) admin; (b) the conversation's creator
-- seeding a dm/group's initial members; (c) an existing member adding others to a group;
-- (d) self-joining a CHANNEL you can already read — safe because channel readability is
-- project/department-based, not membership-based, so this is NOT the circular dm/group case.
-- The conversation must live in the caller's org (pins org_id against a forged value).
create policy conversation_member_insert on public.conversation_member for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and exists (
      select 1 from public.conversation conv
      where conv.id = conversation_id and conv.org_id = public.current_org_id()
    )
    and (
      public.is_admin()
      or exists (
        select 1 from public.conversation conv
        where conv.id = conversation_id and conv.created_by = public.current_profile_id()
      )
      or public.is_conversation_member(conversation_id)
      or (
        profile_id = public.current_profile_id()
        and exists (
          select 1 from public.conversation conv
          where conv.id = conversation_id
            and conv.kind in ('channel_project','channel_department')
            and public.can_read_conversation(conv.id)
        )
      )
    )
  );
-- members advance only their OWN read cursor (last_read_at)
create policy conversation_member_update on public.conversation_member for update to authenticated
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id());

-- ---- message ----
create policy message_select on public.message for select to authenticated
  using (org_id = public.current_org_id() and public.can_read_conversation(conversation_id));
create policy message_insert on public.message for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and author_id = public.current_profile_id()
    and public.can_read_conversation(conversation_id)
  );
-- author may edit body / set edited_at / soft-delete (deleted_at) on their own messages
create policy message_update_own on public.message for update to authenticated
  using (author_id = public.current_profile_id())
  with check (author_id = public.current_profile_id());

-- ---- update-immutability guards (the author-edit path must not relocate or spoof a row) ----
-- Without this, message_update_own (which only pins author_id) would let an author move one
-- of their messages into ANOTHER conversation (injection) or flip its org_id. Freeze every
-- identity/location column; only body / edited_at / deleted_at / updated_at may change.
create or replace function public.message_guard_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.org_id          := old.org_id;
  new.conversation_id := old.conversation_id;
  new.author_id       := old.author_id;
  new.is_system       := old.is_system;
  new.reply_to_id     := old.reply_to_id;
  new.created_at      := old.created_at;
  return new;
end $$;
create trigger message_guard_update_bu before update on public.message
  for each row execute function public.message_guard_update();

-- conversation_member: only the read cursor (last_read_at) may move; pin the rest.
create or replace function public.conversation_member_guard_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.org_id          := old.org_id;
  new.conversation_id := old.conversation_id;
  new.profile_id      := old.profile_id;
  new.created_at      := old.created_at;
  return new;
end $$;
create trigger conversation_member_guard_update_bu before update on public.conversation_member
  for each row execute function public.conversation_member_guard_update();

revoke execute on function
  public.message_guard_update(), public.conversation_member_guard_update()
from anon, authenticated, public;

-- ---- message -> notification routing (mirrors comment_notify_mentions structure) ----
-- Channels: route @[[uuid]] mentions as type 'mention'. DMs/groups: route a 'message'
-- ping to every OTHER member. System messages never notify. Every insert is gated by
-- notif_wants_in_app(); scope is left null with scope_id = conversation_id (no
-- activity_scope value fits a conversation).
create or replace function public.message_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind public.conversation_kind;
  v_pid  uuid;
  r      record;
begin
  if new.is_system then
    return new;
  end if;

  select c.kind into v_kind from public.conversation c where c.id = new.conversation_id;

  if v_kind in ('channel_project','channel_department') then
    for v_pid in
      select distinct (regexp_matches(new.body, '@\[\[([0-9a-fA-F-]{36})\]\]', 'g'))[1]::uuid
    loop
      if v_pid is distinct from new.author_id
         and exists (select 1 from public.profile p where p.id = v_pid and p.org_id = new.org_id)
         and public.notif_wants_in_app(v_pid, 'mention') then
        insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
          values (new.org_id, v_pid, new.author_id, 'mention', null, new.conversation_id,
                  public.notif_name(new.author_id) || ' mentioned you in a message', false);
      end if;
    end loop;
  else  -- dm / group
    for r in
      select cm.profile_id
      from public.conversation_member cm
      where cm.conversation_id = new.conversation_id
        and cm.profile_id is distinct from new.author_id
    loop
      if public.notif_wants_in_app(r.profile_id, 'message') then
        insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
          values (new.org_id, r.profile_id, new.author_id, 'message', null, new.conversation_id,
                  public.notif_name(new.author_id) || ' sent you a message', false);
      end if;
    end loop;
  end if;
  return new;
end $$;
create trigger message_notify_ai after insert on public.message
  for each row execute function public.message_notify();

-- trigger-only function: no client role needs EXECUTE (runs as owner via the trigger)
revoke execute on function public.message_notify() from anon, authenticated, public;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — RLS, SECURITY DEFINER helpers, and trigger-based notification routing are all
   Postgres-only. In a ClickHouse pipeline the visibility predicates become query-layer
   WHERE filters and the notification fan-out becomes an application-side insert. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists message_notify_ai on public.message;
   drop function if exists public.message_notify();
   drop trigger if exists conversation_member_guard_update_bu on public.conversation_member;
   drop trigger if exists message_guard_update_bu on public.message;
   drop function if exists public.conversation_member_guard_update(), public.message_guard_update();
   drop policy if exists message_update_own on public.message;
   drop policy if exists message_insert on public.message;
   drop policy if exists message_select on public.message;
   drop policy if exists conversation_member_update on public.conversation_member;
   drop policy if exists conversation_member_insert on public.conversation_member;
   drop policy if exists conversation_member_select on public.conversation_member;
   drop policy if exists conversation_insert on public.conversation;
   drop policy if exists conversation_select on public.conversation;
   drop function if exists public.can_read_conversation(uuid),
     public.is_conversation_member(uuid), public.can_read_project(uuid); */
