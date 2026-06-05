-- 14_notification_preferences.sql
-- Per-person notification controls behind the "Orbit Notification preferences" screen.
--   * notification_preference — one row per (profile, event type, channel) the user turned OFF
--     or explicitly set; absence of a row means the channel is ON (sensible default).
--   * notification_setting    — one row per profile holding the global "pause all" + snooze.
-- Both are SELF-managed: RLS lets a profile read/write only its own rows (mirrors the
-- recipient-scoped notification table, but here the owner DOES write). The routing layer
-- (migration 16) consults notif_wants_in_app() before inserting in-app notification rows.
-- Additive + non-destructive: new enum + two new tables + one helper.

-- Postgres (runs):

create type public.notification_channel as enum ('in_app','email');

create table public.notification_preference (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organization(id) on delete cascade,
  profile_id uuid not null references public.profile(id)      on delete cascade,
  type       public.notification_type    not null,
  channel    public.notification_channel not null,
  enabled    boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_preference_unique unique (profile_id, type, channel)
);
alter table public.notification_preference enable row level security;
create index notification_preference_profile_idx on public.notification_preference(profile_id);
create trigger notification_preference_set_updated_at before update on public.notification_preference
  for each row execute function public.set_updated_at();

create table public.notification_setting (
  profile_id   uuid primary key references public.profile(id) on delete cascade,
  org_id       uuid not null references public.organization(id) on delete cascade,
  paused       boolean not null default false,
  snooze_until timestamptz,                 -- when set & in the future, treated as paused
  updated_at   timestamptz not null default now()
);
alter table public.notification_setting enable row level security;
create trigger notification_setting_set_updated_at before update on public.notification_setting
  for each row execute function public.set_updated_at();

-- ---- RLS: a profile manages only its own preferences/setting ----
create policy notification_preference_select on public.notification_preference for select to authenticated
  using (profile_id = public.current_profile_id());
create policy notification_preference_ins on public.notification_preference for insert to authenticated
  with check (profile_id = public.current_profile_id() and org_id = public.current_org_id());
create policy notification_preference_upd on public.notification_preference for update to authenticated
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id() and org_id = public.current_org_id());
create policy notification_preference_del on public.notification_preference for delete to authenticated
  using (profile_id = public.current_profile_id());

create policy notification_setting_select on public.notification_setting for select to authenticated
  using (profile_id = public.current_profile_id());
create policy notification_setting_ins on public.notification_setting for insert to authenticated
  with check (profile_id = public.current_profile_id() and org_id = public.current_org_id());
create policy notification_setting_upd on public.notification_setting for update to authenticated
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id() and org_id = public.current_org_id());

-- ---- routing gate: should an in-app notification of this type reach this recipient? ----
-- Default ON. An explicit (type,in_app) row with enabled=false suppresses it.
-- 'blocked' (gate you own) is always on — required, cannot be silenced.
-- 'handoff' requests bypass pause/snooze (urgent, so nothing stalls).
-- Everything else is suppressed while paused or actively snoozed.
create or replace function public.notif_wants_in_app(p_recipient uuid, p_type public.notification_type)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_type = 'blocked' then true
    when exists (
      select 1 from public.notification_preference np
      where np.profile_id = p_recipient and np.type = p_type
        and np.channel = 'in_app' and np.enabled = false
    ) then false
    when p_type = 'handoff' then true
    when exists (
      select 1 from public.notification_setting ns
      where ns.profile_id = p_recipient
        and (ns.paused or (ns.snooze_until is not null and ns.snooze_until > now()))
    ) then false
    else true
  end
$$;
revoke all on function public.notif_wants_in_app(uuid, public.notification_type) from public;
grant execute on function public.notif_wants_in_app(uuid, public.notification_type) to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE notification_preference (
   --   id UUID, org_id UUID, profile_id UUID,
   --   type Enum8('handoff'=1,'approved'=2,'rejected'=3,'changes'=4,'assigned'=5,'reassigned'=6,'blocked'=7,'mention'=8),
   --   channel Enum8('in_app'=1,'email'=2), enabled UInt8 DEFAULT 1,
   --   created_at DateTime64(3), updated_at DateTime64(3)
   -- ) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (profile_id, type, channel);
   -- CREATE TABLE notification_setting (
   --   profile_id UUID, org_id UUID, paused UInt8 DEFAULT 0,
   --   snooze_until Nullable(DateTime64(3)), updated_at DateTime64(3)
   -- ) ENGINE = ReplacingMergeTree(updated_at) ORDER BY (profile_id);
   -- notif_wants_in_app is a Postgres function used inside routing triggers — no CH equivalent. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.notif_wants_in_app(uuid, public.notification_type);
   drop table if exists public.notification_setting;
   drop table if exists public.notification_preference;
   drop type  if exists public.notification_channel; */
