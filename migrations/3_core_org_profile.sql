-- 3_core_org_profile.sql
-- Organization (tenant root + first-run gate) and profile (person identity, 1:1-able
-- with auth.users but seedable as "invited" before an account exists). Plus the shared
-- updated_at trigger, org/role RLS helpers, and the signup trigger.

-- Postgres (runs):

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create table public.organization (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  logo_url       text,
  settings       jsonb not null default '{}'::jsonb,
  setup_complete boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
alter table public.organization enable row level security;
create trigger organization_set_updated_at before update on public.organization
  for each row execute function public.set_updated_at();

-- profile: id is the in-app person identity (referenced by every assignee/member FK).
-- user_id links to auth.users once the person signs up (null while merely "invited").
create table public.profile (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid unique references auth.users(id) on delete cascade,
  org_id       uuid not null references public.organization(id) on delete cascade,
  full_name    text,
  email        text not null,
  avatar_color text not null default '#64748b',
  avatar_url   text,
  org_role     public.org_role not null default 'member',
  status       public.user_status not null default 'invited',
  last_seen_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint profile_org_email_key unique (org_id, email)  -- emails stored lower-cased
);
alter table public.profile enable row level security;
create index profile_org_idx on public.profile(org_id);
create index profile_user_idx on public.profile(user_id);
create trigger profile_set_updated_at before update on public.profile
  for each row execute function public.set_updated_at();

-- ---- RLS helpers (SECURITY DEFINER + STABLE + empty search_path: recursion-free) ----
create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.org_id from public.profile p where p.user_id = auth.uid()
$$;

create or replace function public.current_org_role()
returns public.org_role language sql stable security definer set search_path = '' as $$
  select p.org_role from public.profile p where p.user_id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.current_org_role() = 'admin'
$$;

create or replace function public.is_admin_or_shareholder()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.current_org_role() in ('admin','shareholder')
$$;

revoke all on function public.current_org_id(), public.current_org_role(),
  public.is_admin(), public.is_admin_or_shareholder() from public;
grant execute on function public.current_org_id(), public.current_org_role(),
  public.is_admin(), public.is_admin_or_shareholder() to authenticated;

-- ---- Signup: create/link a profile on new auth user ----
-- First ever signup bootstraps the org as admin; otherwise links an invited profile by
-- email (preserving its seeded org_role), or creates a plain member in the existing org.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select o.id into v_org from public.organization o order by o.created_at asc limit 1;
  if v_org is null then
    insert into public.organization(name, setup_complete) values ('My Organization', false)
      returning id into v_org;
    insert into public.profile (user_id, org_id, email, full_name, org_role, status)
    values (new.id, v_org, lower(new.email), new.raw_user_meta_data->>'full_name', 'admin', 'active');
  else
    insert into public.profile (user_id, org_id, email, full_name, org_role, status)
    values (new.id, v_org, lower(new.email), new.raw_user_meta_data->>'full_name', 'member', 'active')
    on conflict (org_id, email) do update
      set user_id = excluded.user_id, status = 'active';  -- link invited profile; keep its org_role
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE organization (id UUID, name String, logo_url Nullable(String),
   --   settings String, setup_complete UInt8, created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY id;
   -- CREATE TABLE profile (id UUID, user_id Nullable(UUID), org_id UUID, full_name Nullable(String),
   --   email String, avatar_color String, avatar_url Nullable(String),
   --   org_role Enum8('shareholder'=1,'admin'=2,'member'=3),
   --   status Enum8('active'=1,'invited'=2,'disabled'=3), last_seen_at Nullable(DateTime64(3)),
   --   created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (org_id, id);
   -- RLS, SECURITY DEFINER functions and triggers are Postgres-only — no ClickHouse equivalent. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop trigger if exists on_auth_user_created on auth.users;
   drop function if exists public.handle_new_user();
   drop function if exists public.is_admin_or_shareholder(), public.is_admin(),
     public.current_org_role(), public.current_org_id();
   drop table if exists public.profile;
   drop table if exists public.organization;
   drop function if exists public.set_updated_at(); */
