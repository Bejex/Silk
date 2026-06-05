-- 1_extensions.sql
-- Ensure required extensions. gen_random_uuid() is a Postgres 13+ core function
-- (Supabase runs PG15+), so no extension is strictly required for UUIDs; this guard
-- keeps pgcrypto present for parity with other environments. Idempotent.

-- Postgres (runs):
create extension if not exists pgcrypto with schema extensions;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — ClickHouse has no extension system for these. Use generateUUIDv4() for ids,
   lowerUTF8() for case-insensitive comparisons, and token/ngram bloom-filter indexes
   for text search. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- pgcrypto is shared/managed by Supabase; do not drop. */
