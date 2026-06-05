-- 4_departments.sql
-- Departments and membership. ZERO rows seeded by schema migrations (PRD invariant);
-- the dev seed (10_seed_dev) is the only place example departments appear.

-- Postgres (runs):
create table public.department (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organization(id) on delete cascade,
  name        text not null,
  description text,
  icon        text not null default 'building-2',
  color       text not null default '#64748b',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.department enable row level security;
create unique index department_org_name_key on public.department(org_id, lower(name));
create index department_org_idx on public.department(org_id);
create trigger department_set_updated_at before update on public.department
  for each row execute function public.set_updated_at();

create table public.department_member (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organization(id) on delete cascade,
  department_id uuid not null references public.department(id) on delete cascade,
  profile_id    uuid not null references public.profile(id) on delete cascade,
  dept_role     public.dept_role not null default 'member',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint department_member_unique unique (department_id, profile_id)
);
alter table public.department_member enable row level security;
create index dm_dept_idx on public.department_member(department_id);
create index dm_profile_idx on public.department_member(profile_id);
create trigger department_member_set_updated_at before update on public.department_member
  for each row execute function public.set_updated_at();

-- dept membership helpers (definer → no recursion)
create or replace function public.is_dept_member(dept uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.department_member dm
    join public.profile p on p.id = dm.profile_id
    where dm.department_id = dept and p.user_id = auth.uid()
  )
$$;
create or replace function public.is_dept_boss(dept uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.department_member dm
    join public.profile p on p.id = dm.profile_id
    where dm.department_id = dept and p.user_id = auth.uid()
      and dm.dept_role in ('owner','pm')
  )
$$;
revoke all on function public.is_dept_member(uuid), public.is_dept_boss(uuid) from public;
grant execute on function public.is_dept_member(uuid), public.is_dept_boss(uuid) to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE department (id UUID, org_id UUID, name String, description Nullable(String),
   --   icon String, color String, created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (org_id, id);
   -- CREATE TABLE department_member (id UUID, org_id UUID, department_id UUID, profile_id UUID,
   --   dept_role Enum8('owner'=1,'pm'=2,'member'=3), created_at DateTime64(3), updated_at DateTime64(3))
   --   ENGINE = ReplacingMergeTree(updated_at) ORDER BY (department_id, profile_id);
   -- Helper functions/RLS are Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.is_dept_boss(uuid), public.is_dept_member(uuid);
   drop table if exists public.department_member;
   drop table if exists public.department; */
