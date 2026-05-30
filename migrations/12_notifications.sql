-- 12_notifications.sql
-- In-app notifications: a per-recipient feed powering the top-bar bell popover
-- and the /notifications page (Orbit Notifications design). Rows are strictly
-- recipient-scoped via RLS. Clients never INSERT — population happens via the
-- dev seed below and (later) SECURITY DEFINER event routing off hand-off /
-- assignment / mention events. See docs/design-gaps/notifications-backend.md.
-- Additive + non-destructive: new enum + new table only.

-- Postgres (runs):

create type public.notification_type as enum
  ('handoff','approved','rejected','changes','assigned','reassigned','blocked','mention');

create table public.notification (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organization(id) on delete cascade,
  recipient_id uuid not null references public.profile(id)      on delete cascade,
  actor_id     uuid          references public.profile(id)      on delete set null,
  type         public.notification_type not null,
  scope        public.activity_scope,          -- task|handoff|project|department|workstream (nullable)
  scope_id     uuid,                            -- polymorphic target (no FK, mirrors activity)
  body         text not null,                   -- rendered one-line copy (plain text; React adds styling)
  action       boolean not null default false,  -- true => inline Accept/Decline (hand-off request)
  read_at      timestamptz,                     -- null = unread
  created_at   timestamptz not null default now()
);

create index notification_recipient_idx
  on public.notification (recipient_id, created_at desc);

alter table public.notification enable row level security;

-- recipients see only their own notifications
create policy notification_select on public.notification for select to authenticated
  using (recipient_id = public.current_profile_id());

-- recipients may mark their own notifications read (update read_at)
create policy notification_update on public.notification for update to authenticated
  using (recipient_id = public.current_profile_id())
  with check (recipient_id = public.current_profile_id());

-- No INSERT / DELETE policy on purpose: clients cannot create or remove
-- notifications. The dev seed + future SECURITY DEFINER routing populate them.

-- ---------------------------------------------------------------------------
-- DEV SEED (safe, additive, fixed UUIDs, ON CONFLICT DO NOTHING).
-- Recipient = Dana Keller (the claimable admin from 10_seed_dev.sql). Mirrors
-- the prototype's sample feed: 6 unread "today" + 4 read "earlier" = badge "6".
-- ---------------------------------------------------------------------------
insert into public.notification (id, org_id, recipient_id, actor_id, type, scope, scope_id, body, action, read_at, created_at) values
  ('00000000-0000-4000-a000-0000000a4001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b006', 'approved',   'project', '00000000-0000-4000-a000-00000000c001', 'Sam Park approved the Security gate on Implement Tool X',                      false, null,  now() - interval '28 minutes'),
  ('00000000-0000-4000-a000-0000000a4002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b004', 'handoff',    'handoff', '00000000-0000-4000-a000-0000000a1001', 'Mira Rao requested a hand-off to Security on Implement Tool X',                true,  null,  now() - interval '1 hour'),
  ('00000000-0000-4000-a000-0000000a4003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b008', 'assigned',   'task',    '00000000-0000-4000-a000-00000000f007', 'Priya Shah assigned you Provision production environment on Implement Tool X', false, null,  now() - interval '2 hours'),
  ('00000000-0000-4000-a000-0000000a4004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b003', 'mention',    'task',    '00000000-0000-4000-a000-00000000f007', 'Jonah Lee mentioned you in a comment on Implement Tool X',                     false, null,  now() - interval '3 hours'),
  ('00000000-0000-4000-a000-0000000a4005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b002', 'changes',    'handoff', '00000000-0000-4000-a000-0000000a1003', 'Nadia Roe requested changes on Data-flow review: analytics PII handling',      false, null,  now() - interval '4 hours'),
  ('00000000-0000-4000-a000-0000000a4006', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b007', 'rejected',   'project', '00000000-0000-4000-a000-00000000c005', 'Amir Osei rejected the hand-off to Legal on Website Relaunch',                 false, null,  now() - interval '5 hours'),
  ('00000000-0000-4000-a000-0000000a4007', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', null,                                   'blocked',    'project', '00000000-0000-4000-a000-00000000c001', 'Implement Tool X is blocked by the Security gate',                             false, now(), now() - interval '1 day'),
  ('00000000-0000-4000-a000-0000000a4008', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b008', 'reassigned', null,      null,                                   'Priya Shah reassigned Infra capacity plan from you to Erik Mraz',              false, now(), now() - interval '1 day' - interval '2 hours'),
  ('00000000-0000-4000-a000-0000000a4009', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b010', 'approved',   'project', '00000000-0000-4000-a000-00000000c006', 'Erik Mraz approved the Legal gate on ERP Migration',                           false, now(), now() - interval '2 days'),
  ('00000000-0000-4000-a000-0000000a4010', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b008', 'assigned',   'task',    '00000000-0000-4000-a000-00000000f011', 'Priya Shah assigned you Review pen-test findings on Implement Tool X',         false, now(), now() - interval '2 days' - interval '3 hours')
on conflict (id) do nothing;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE notification (
   --   id UUID, org_id UUID, recipient_id UUID, actor_id Nullable(UUID),
   --   type Enum8('handoff'=1,'approved'=2,'rejected'=3,'changes'=4,'assigned'=5,'reassigned'=6,'blocked'=7,'mention'=8),
   --   scope Nullable(String), scope_id Nullable(UUID), body String,
   --   action UInt8 DEFAULT 0, read_at Nullable(DateTime64(3)), created_at DateTime64(3) DEFAULT now64()
   -- ) ENGINE = MergeTree ORDER BY (recipient_id, created_at);
   -- (enum lives in the column; RLS has no ClickHouse equivalent.) */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop policy if exists notification_update on public.notification;
   drop policy if exists notification_select on public.notification;
   drop table if exists public.notification;
   drop type  if exists public.notification_type; */
