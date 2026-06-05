-- 9_views_rpcs.sql
-- Derived-stat views (security_invoker so they respect caller RLS) and the transactional,
-- role-gated RPCs the screens call for multi-table writes.

-- Postgres (runs):

create or replace view public.v_project_stats as
  select p.id as project_id, p.org_id,
    count(t.*) as total,
    count(t.*) filter (where t.status = 'done') as done,
    case when count(t.*) = 0 then 0
         else round(100.0 * count(t.*) filter (where t.status = 'done') / count(t.*)) end as progress
  from public.project p
  left join public.task t on t.project_id = p.id
  group by p.id, p.org_id;
alter view public.v_project_stats set (security_invoker = on);

create or replace view public.v_workstream_stats as
  select pd.id as pd_id, pd.project_id, pd.org_id,
    count(t.*) as total,
    count(t.*) filter (where t.status = 'done') as done,
    count(t.*) filter (where t.status <> 'done') as open,
    case when count(t.*) = 0 then 0
         else round(100.0 * count(t.*) filter (where t.status = 'done') / count(t.*)) end as progress
  from public.project_department pd
  left join public.task t on t.project_department_id = pd.id
  group by pd.id, pd.project_id, pd.org_id;
alter view public.v_workstream_stats set (security_invoker = on);

grant select on public.v_project_stats, public.v_workstream_stats to authenticated;

-- fallback project-key derivation (client normally passes a richer key from create.js)
create or replace function public.derive_key(p_name text)
returns text language sql immutable as $$
  select upper(left(regexp_replace(coalesce(p_name, ''), '[^a-zA-Z0-9]', '', 'g'), 6))
$$;

-- admin flips the first-run gate at the end of the wizard
create or replace function public.complete_setup()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'only admin can complete setup'; end if;
  update public.organization set setup_complete = true where id = public.current_org_id();
end $$;

-- create a project + its workstreams + flow edges atomically (shareholder/admin)
create or replace function public.create_project(payload jsonb)
returns public.project language plpgsql security definer set search_path = '' as $$
declare
  v_org  uuid := public.current_org_id();
  v_proj public.project;
  v_key  text; v_base text; v_n int := 1;
  v_pd   uuid; d jsonb; e jsonb;
begin
  if not public.is_admin_or_shareholder() then
    raise exception 'only shareholder/admin can create projects';
  end if;

  v_key := upper(coalesce(nullif(payload->>'key', ''), public.derive_key(payload->>'name')));
  v_base := v_key;
  while exists (select 1 from public.project where org_id = v_org and key = v_key) loop
    v_n := v_n + 1; v_key := v_base || '-' || v_n;
  end loop;

  insert into public.project (org_id, key, name, description, created_by, target_date, health)
  values (v_org, v_key, payload->>'name', nullif(payload->>'description', ''),
          public.current_profile_id(), nullif(payload->>'target_date', '')::date, 'on_track')
  returning * into v_proj;

  create temporary table _pdmap (department_id uuid, pd_id uuid) on commit drop;
  for d in select * from jsonb_array_elements(coalesce(payload->'departments', '[]'::jsonb)) loop
    insert into public.project_department (org_id, project_id, department_id, stage_index, parallel_group, lead_id)
    values (v_org, v_proj.id, (d->>'department_id')::uuid, coalesce((d->>'stage_index')::int, 0),
            (d->>'parallel_group')::int, nullif(d->>'lead_id', '')::uuid)
    returning id into v_pd;
    insert into _pdmap values ((d->>'department_id')::uuid, v_pd);
  end loop;

  if payload ? 'milestone' then
    insert into public.project_department (org_id, project_id, is_milestone, milestone_label, milestone_date, stage_index)
    values (v_org, v_proj.id, true, payload->'milestone'->>'label',
            nullif(payload->'milestone'->>'date', '')::date,
            coalesce((payload->'milestone'->>'stage_index')::int, 999));
  end if;

  for e in select * from jsonb_array_elements(coalesce(payload->'edges', '[]'::jsonb)) loop
    insert into public.workstream_edge (org_id, project_id, from_pd_id, to_pd_id, kind)
    select v_org, v_proj.id,
           (select pd_id from _pdmap where department_id = (e->>'from_department_id')::uuid),
           (select pd_id from _pdmap where department_id = (e->>'to_department_id')::uuid),
           (e->>'kind')::public.handoff_kind
    where exists (select 1 from _pdmap where department_id = (e->>'from_department_id')::uuid)
      and exists (select 1 from _pdmap where department_id = (e->>'to_department_id')::uuid);
  end loop;

  return v_proj;
end $$;

-- resolve a hand-off (target-dept boss/admin); writes status + system message + activity,
-- and unlocks the target workstream when all its incoming approvals have cleared (flow-engine lite)
create or replace function public.resolve_handoff(p_handoff uuid, p_decision text, p_note text default null)
returns public.handoff language plpgsql security definer set search_path = '' as $$
declare v_h public.handoff; v_status public.handoff_status; v_actor uuid := public.current_profile_id();
begin
  select * into v_h from public.handoff where id = p_handoff;
  if v_h.id is null then raise exception 'hand-off not found'; end if;
  if not (public.is_admin() or public.is_dept_boss(v_h.to_department_id)) then
    raise exception 'only the target department boss can resolve this hand-off';
  end if;

  v_status := case p_decision
    when 'approve' then 'approved'
    when 'reject'  then 'rejected'
    when 'changes' then 'changes_requested'
    else null end::public.handoff_status;
  if v_status is null then raise exception 'invalid decision: %', p_decision; end if;

  update public.handoff set status = v_status, resolved_by = v_actor, resolved_at = now()
    where id = p_handoff returning * into v_h;

  insert into public.handoff_message (org_id, handoff_id, author_id, body, is_system, system_kind)
    values (v_h.org_id, p_handoff, v_actor, coalesce(nullif(p_note, ''), p_decision), true, p_decision);

  insert into public.activity (org_id, scope, scope_id, actor_id, type, payload)
    values (v_h.org_id, 'handoff', p_handoff, v_actor, v_status::text,
            jsonb_build_object('handoff', v_h.title));

  if v_status = 'approved' then
    if not exists (
      select 1 from public.handoff h
      where h.project_id = v_h.project_id and h.to_department_id = v_h.to_department_id
        and h.kind = 'approval'
        and h.status in ('pending','accepted','in_progress','changes_requested')
    ) then
      update public.task t set locked = false
      from public.project_department pd
      where pd.id = t.project_department_id
        and pd.project_id = v_h.project_id
        and pd.department_id = v_h.to_department_id;
    end if;
  end if;

  return v_h;
end $$;

-- admin invites a user (creates an invited profile + optional department memberships)
create or replace function public.invite_user(p_email text, p_org_role public.org_role default 'member', p_dept_ids uuid[] default '{}')
returns public.profile language plpgsql security definer set search_path = '' as $$
declare v_org uuid := public.current_org_id(); v_prof public.profile; v_dept uuid;
begin
  if not public.is_admin() then raise exception 'only admin can invite users'; end if;
  insert into public.profile (org_id, email, org_role, status)
    values (v_org, lower(p_email), p_org_role, 'invited')
    on conflict (org_id, email) do update set org_role = excluded.org_role
    returning * into v_prof;
  if p_dept_ids is not null then
    foreach v_dept in array p_dept_ids loop
      insert into public.department_member (org_id, department_id, profile_id, dept_role)
        values (v_org, v_dept, v_prof.id, 'member')
        on conflict (department_id, profile_id) do nothing;
    end loop;
  end if;
  return v_prof;
end $$;

revoke all on function public.create_project(jsonb), public.resolve_handoff(uuid, text, text),
  public.invite_user(text, public.org_role, uuid[]), public.complete_setup() from public;
grant execute on function public.create_project(jsonb), public.resolve_handoff(uuid, text, text),
  public.invite_user(text, public.org_role, uuid[]), public.complete_setup() to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- Views become parameterized SELECTs / materialized views in ClickHouse, e.g.:
   -- CREATE MATERIALIZED VIEW v_project_stats ... ENGINE = SummingMergeTree ...
   -- The RPCs are transactional Postgres functions — no ClickHouse equivalent (CH is
   -- not a transactional OLTP store; these writes stay in Postgres). */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.invite_user(text, public.org_role, uuid[]),
     public.resolve_handoff(uuid, text, text), public.create_project(jsonb),
     public.complete_setup(), public.derive_key(text);
   drop view if exists public.v_workstream_stats, public.v_project_stats; */
