-- 45_calendar_reminder_enum.sql
-- Add the 'reminder' notification type so the Calendar's reminder watcher can fire a
-- reminder into the existing bell (via the SECURITY DEFINER fire_reminder() RPC added in 46).
--
-- This is split into its own migration ON PURPOSE: Postgres forbids USING a newly added enum
-- value in the same transaction that adds it. fire_reminder() (migration 46) references
-- 'reminder'::notification_type, so the value must be committed first. Mirrors how 22 added
-- the 'message'/'meeting_invite'/'meeting_started' values standalone. Additive only.

-- Postgres (runs):

alter type public.notification_type add value if not exists 'reminder';

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- (enum membership lives in the column definition; adding 'reminder' would be a column
--  type change: Enum8(... ,'reminder'=9). No transactional constraint there.)

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- Postgres cannot DROP a value from an enum; reverting requires recreating the type.
   -- Left intentionally irreversible (additive value only). */
