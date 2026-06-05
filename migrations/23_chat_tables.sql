-- 23_chat_tables.sql
-- Chat surfaces: conversations (project/department channels + DMs + groups), their
-- membership + per-member read cursor, and messages (a comment-shaped table with reply
-- threading + edit/soft-delete). Channels are AUTO-PROVISIONED: creating a project or a
-- department fires a trigger that materializes its single channel conversation, so the
-- chat list always mirrors the org structure without any client write. A message insert
-- bumps its conversation's updated_at (so the inbox sorts by recency), and an unread view
-- powers the per-conversation badge. RLS lives in 25; this file is schema + triggers only.

-- Postgres (runs):

-- ---- conversation: one row per chat surface ----
create table public.conversation (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organization(id) on delete cascade,
  kind          public.conversation_kind not null,
  project_id    uuid references public.project(id)    on delete cascade,  -- set iff channel_project
  department_id uuid references public.department(id) on delete cascade,  -- set iff channel_department
  title         text,                                                     -- group display name
  created_by    uuid references public.profile(id)    on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- a project/department channel is bound to exactly its row; dm/group bind to neither
  constraint conversation_project_link check (
    (kind = 'channel_project') = (project_id is not null)),
  constraint conversation_department_link check (
    (kind = 'channel_department') = (department_id is not null))
);
alter table public.conversation enable row level security;
-- exactly one channel per project / per department
create unique index conversation_project_uniq
  on public.conversation(project_id)    where kind = 'channel_project';
create unique index conversation_department_uniq
  on public.conversation(department_id) where kind = 'channel_department';
create index conversation_org_idx on public.conversation(org_id, updated_at desc);
create trigger conversation_set_updated_at before update on public.conversation
  for each row execute function public.set_updated_at();

-- ---- conversation_member: who's in a conversation + their read cursor ----
create table public.conversation_member (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organization(id)   on delete cascade,
  conversation_id uuid not null references public.conversation(id)   on delete cascade,
  profile_id      uuid not null references public.profile(id)        on delete cascade,
  last_read_at    timestamptz,                  -- null = never opened (everything unread)
  created_at      timestamptz not null default now(),
  constraint conversation_member_unique unique (conversation_id, profile_id)
);
alter table public.conversation_member enable row level security;
create index conversation_member_profile_idx on public.conversation_member(profile_id);

-- ---- message: comment-shaped, plus reply threading + edit/soft-delete ----
create table public.message (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organization(id) on delete cascade,
  conversation_id uuid not null references public.conversation(id) on delete cascade,
  author_id       uuid references public.profile(id)               on delete set null,
  body            text not null,
  reply_to_id     uuid references public.message(id)               on delete set null,
  is_system       boolean not null default false,
  edited_at       timestamptz,                  -- set when the author edits the body
  deleted_at      timestamptz,                  -- soft delete; row stays for thread integrity
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.message enable row level security;
create index message_conversation_idx on public.message(conversation_id, created_at);
create trigger message_set_updated_at before update on public.message
  for each row execute function public.set_updated_at();

-- ---- a new message bumps its conversation's updated_at (inbox recency sort) ----
create or replace function public.message_touch_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversation set updated_at = now() where id = new.conversation_id;
  return new;
end $$;
create trigger message_touch_conversation_ai after insert on public.message
  for each row execute function public.message_touch_conversation();

-- ---- channel auto-provision: every project/department gets its single channel ----
-- Idempotent against the unique partial indexes; created_by copies the row's creator
-- when the source table carries one (project.created_by; department has none -> null).
create or replace function public.project_make_channel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.conversation(org_id, kind, project_id, created_by)
    values (new.org_id, 'channel_project', new.id, new.created_by)
  on conflict do nothing;
  return new;
end $$;
create trigger project_make_channel_ai after insert on public.project
  for each row execute function public.project_make_channel();

create or replace function public.department_make_channel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.conversation(org_id, kind, department_id, created_by)
    values (new.org_id, 'channel_department', new.id, null)
  on conflict do nothing;
  return new;
end $$;
create trigger department_make_channel_ai after insert on public.department
  for each row execute function public.department_make_channel();

-- trigger-only functions: no client role needs EXECUTE (run as owner via the trigger)
revoke execute on function
  public.message_touch_conversation(), public.project_make_channel(),
  public.department_make_channel()
from anon, authenticated, public;

-- ---- unread badge source: per (conversation, member) count of others' live messages ----
-- security_invoker = on so the view is evaluated under the caller's RLS (a member only
-- ever sees their own rows because conversation_member RLS scopes the base table).
create view public.v_conversation_unread
with (security_invoker = on) as
  select
    cm.conversation_id,
    cm.profile_id,
    count(m.id) as unread_count
  from public.conversation_member cm
  left join public.message m
    on m.conversation_id = cm.conversation_id
   and m.created_at > coalesce(cm.last_read_at, 'epoch'::timestamptz)
   and m.author_id is distinct from cm.profile_id
   and m.deleted_at is null
  group by cm.conversation_id, cm.profile_id;

-- ---- backfill: the auto-provision triggers only fire on INSERT, so materialize the
-- channel for every project/department that already existed when this migration ran.
-- Idempotent (guarded by NOT EXISTS + the unique partial indexes).
insert into public.conversation (org_id, kind, project_id, created_by)
  select p.org_id, 'channel_project', p.id, p.created_by
  from public.project p
  where not exists (
    select 1 from public.conversation c where c.project_id = p.id and c.kind = 'channel_project');
insert into public.conversation (org_id, kind, department_id, created_by)
  select d.org_id, 'channel_department', d.id, null
  from public.department d
  where not exists (
    select 1 from public.conversation c where c.department_id = d.id and c.kind = 'channel_department');

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE conversation (id UUID, org_id UUID,
   --   kind Enum8('channel_project'=1,'channel_department'=2,'dm'=3,'group'=4),
   --   project_id Nullable(UUID), department_id Nullable(UUID), title Nullable(String),
   --   created_by Nullable(UUID), created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (org_id, id);
   -- CREATE TABLE conversation_member (id UUID, org_id UUID, conversation_id UUID,
   --   profile_id UUID, last_read_at Nullable(DateTime64(3)), created_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(created_at) ORDER BY (conversation_id, profile_id);
   -- CREATE TABLE message (id UUID, org_id UUID, conversation_id UUID, author_id Nullable(UUID),
   --   body String, reply_to_id Nullable(UUID), is_system UInt8 DEFAULT 0,
   --   edited_at Nullable(DateTime64(3)), deleted_at Nullable(DateTime64(3)),
   --   created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (conversation_id, created_at);
   -- Triggers (touch/auto-provision) and the unread view are Postgres-only; the unread
   -- count would be an application-side or materialized-view aggregation in ClickHouse. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop view if exists public.v_conversation_unread;
   drop trigger if exists department_make_channel_ai on public.department;
   drop trigger if exists project_make_channel_ai on public.project;
   drop trigger if exists message_touch_conversation_ai on public.message;
   drop function if exists public.department_make_channel(), public.project_make_channel(),
     public.message_touch_conversation();
   drop table if exists public.message;
   drop table if exists public.conversation_member;
   drop table if exists public.conversation; */
