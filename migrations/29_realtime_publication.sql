-- 29_realtime_publication.sql
-- Light up Supabase Realtime for the chat + notification tables by adding them to the
-- `supabase_realtime` publication. Realtime change events are STILL gated by RLS (the
-- subscriber only receives rows its policies allow), so every policy from 23/25 doubles as
-- the live-event boundary — no extra authorization needed here. This finally makes messages
-- stream live, unread badges increment in real time, and the notification bell update without
-- a refetch. (Meeting tables are added to the publication by the meetings migrations.)
--
-- Idempotent: each ADD TABLE is guarded so re-running can't error on an already-published table.

-- Postgres (runs):
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message') then
    alter publication supabase_realtime add table public.message;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation') then
    alter publication supabase_realtime add table public.conversation;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation_member') then
    alter publication supabase_realtime add table public.conversation_member;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notification') then
    alter publication supabase_realtime add table public.notification;
  end if;
end $$;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — logical-replication publications and Supabase Realtime are Postgres/Supabase-only.
   A ClickHouse pipeline would stream changes via a CDC connector or Kafka, not a publication. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   alter publication supabase_realtime drop table public.notification;
   alter publication supabase_realtime drop table public.conversation_member;
   alter publication supabase_realtime drop table public.conversation;
   alter publication supabase_realtime drop table public.message; */
