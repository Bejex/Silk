-- 22_chat_meeting_enums.sql
-- Enum vocabularies for the chat + meetings features, plus the new notification_type
-- values their routing triggers will emit. Created up front (ahead of the chat tables in
-- 23 and the meeting tables later) so downstream migrations need no type-ordering dance.
--
-- IMPORTANT: `alter type ... add value` cannot run in the same transaction as the first
-- use of that value, so the new notification_type values are ONLY ADDED here (never used
-- in this migration) — they commit cleanly. First use lands later: 'message' in 25
-- (chat notify routing), 'meeting_invite' / 'meeting_started' in 27 (meeting routing).

-- Postgres (runs):

-- conversation surface kinds: department/project channels (auto-provisioned), plus
-- ad-hoc 1:1 DMs and named group chats.
create type public.conversation_kind as enum ('channel_project','channel_department','dm','group');

-- meeting vocabularies (used by the later meeting migrations; defined now for ordering)
create type public.meeting_kind          as enum ('huddle','scheduled');
create type public.meeting_status        as enum ('scheduled','live','ended','canceled');
create type public.meeting_role          as enum ('host','participant');
create type public.meeting_invite_status as enum ('invited','accepted','declined','waiting','admitted');

-- Extend the existing notification feed vocabulary. ADD VALUE is idempotent + additive;
-- these are added here but first USED in later migrations (see header note).
alter type public.notification_type add value if not exists 'message';
alter type public.notification_type add value if not exists 'meeting_invite';
alter type public.notification_type add value if not exists 'meeting_started';

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- ClickHouse has no standalone CREATE TYPE enums; each lives in its column, e.g.:
   -- conversation_kind  Enum8('channel_project'=1,'channel_department'=2,'dm'=3,'group'=4)
   -- meeting_kind       Enum8('huddle'=1,'scheduled'=2)
   -- meeting_status     Enum8('scheduled'=1,'live'=2,'ended'=3,'canceled'=4)
   -- meeting_role       Enum8('host'=1,'participant'=2)
   -- meeting_invite_status Enum8('invited'=1,'accepted'=2,'declined'=3,'waiting'=4,'admitted'=5)
   -- The notification_type column simply gains the extra Enum8 members
   -- ('message','meeting_invite','meeting_started'); there is no ALTER TYPE step. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- Postgres cannot remove a value from an enum, so the three notification_type additions
   -- ('message','meeting_invite','meeting_started') are irreversible without recreating the
   -- type. To fully revert, drop dependents and recreate notification_type from 12_notifications.
   drop type if exists public.meeting_invite_status, public.meeting_role,
     public.meeting_status, public.meeting_kind;
   drop type if exists public.conversation_kind; */
