-- 33_realtime_handoff_publication.sql
-- Light up Supabase Realtime for the hand-off tables by adding them to the
-- `supabase_realtime` publication, so the Hand-off Inbox updates live: a new gate /
-- request streams in, a resolution flips its status, and a new note appears — all
-- without a refetch. Realtime change events are STILL gated by RLS (the subscriber
-- only receives rows its policies allow), so the existing hand-off policies double as
-- the live-event boundary — no extra authorization needed here.
--
-- Idempotent: each ADD TABLE is guarded so re-running can't error on an already-published table.

-- Postgres (runs):
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'handoff') then
    alter publication supabase_realtime add table public.handoff;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'handoff_message') then
    alter publication supabase_realtime add table public.handoff_message;
  end if;
end $$;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — logical-replication publications and Supabase Realtime are Postgres/Supabase-only.
   A ClickHouse pipeline would stream changes via a CDC connector or Kafka, not a publication. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   alter publication supabase_realtime drop table public.handoff_message;
   alter publication supabase_realtime drop table public.handoff; */
