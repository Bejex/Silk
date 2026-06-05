-- 37_handoff_request.sql
-- Member -> boss pre-approval before a cross-department hand-off. Today a plain Member cannot
-- start a hand-off (handoff_insert requires is_dept_boss(from_department_id)). This adds an
-- intra-department approval stage IN FRONT of the existing flow:
--
--   1. A Member submits a `handoff_request` from their OWN department to a target department
--      (a redirect / approval ask), with an optional linked task.
--   2. The request routes to the member's-own-department Owners/PMs (the approvers).
--   3. On APPROVE, `review_handoff_request` creates the REAL `public.handoff` row (so every
--      downstream trigger — handoff_notify_created, realtime, the Hand-off Inbox — fires
--      exactly as before, now targeting the other department). On REJECT it stops.
--
-- A dedicated table (not a new handoff status) keeps the audit-clean `handoff` flow untouched
-- and keeps un-approved asks out of the Hand-off Inbox. State changes go ONLY through the RPC,
-- so a member can never self-approve.
--
-- Additive + non-destructive: new table + RLS + RPC + notify triggers + realtime publication.

-- Postgres (runs):

create table public.handoff_request (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null references public.organization(id) on delete cascade,
  project_id           uuid references public.project(id) on delete cascade,
  from_department_id   uuid not null references public.department(id) on delete restrict, -- requester's own dept (its boss approves)
  to_department_id     uuid not null references public.department(id) on delete restrict, -- eventual cross-dept target
  task_id              uuid references public.task(id) on delete set null,
  kind                 public.handoff_kind not null,                 -- 'handoff' | 'approval'
  title                text not null,
  note                 text,
  status               text not null default 'pending'
                         check (status in ('pending','approved','rejected')),
  requested_by         uuid references public.profile(id) on delete set null,
  reviewed_by          uuid references public.profile(id) on delete set null,
  resulting_handoff_id uuid references public.handoff(id) on delete set null,
  created_at           timestamptz not null default now(),
  reviewed_at          timestamptz
);
create index hr_to_idx           on public.handoff_request(to_department_id, status);
create index hr_from_idx         on public.handoff_request(from_department_id, status);
create index hr_requested_by_idx on public.handoff_request(requested_by);
alter table public.handoff_request enable row level security;

-- the requester sees their own asks; the requester's-dept boss (+ admin) sees them to review
create policy handoff_request_select on public.handoff_request for select to authenticated
  using (
    org_id = public.current_org_id()
    and (
      requested_by = public.current_profile_id()
      or public.is_admin()
      or public.is_dept_boss(from_department_id)
    )
  );
-- the NEW capability: any member of their OWN department may submit a request (author-stamped)
create policy handoff_request_insert on public.handoff_request for insert to authenticated
  with check (
    org_id = public.current_org_id()
    and requested_by = public.current_profile_id()
    and public.is_dept_member(from_department_id)
  );
-- No client UPDATE/DELETE policy: approve/reject happens ONLY via review_handoff_request().

-- ---- review RPC: approve (-> create the real hand-off) or reject. Boss/admin of the
-- requester's dept only. Definer so it can write the audit-protected handoff + activity. ----
create or replace function public.review_handoff_request(
  p_request  uuid,
  p_decision text,                 -- 'approve' | 'reject'
  p_note     text default null
) returns public.handoff_request
language plpgsql security definer set search_path = '' as $$
declare
  v_req    public.handoff_request;
  v_actor  uuid := public.current_profile_id();
  v_handoff uuid;
begin
  select * into v_req from public.handoff_request where id = p_request;
  if v_req.id is null then
    raise exception 'redirect request not found';
  end if;
  -- only the requester's-department boss (or admin) may review
  if not (public.is_admin() or public.is_dept_boss(v_req.from_department_id)) then
    raise exception 'only a boss of the requesting department can review this request';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'request already reviewed (%)', v_req.status;
  end if;
  if p_decision not in ('approve','reject') then
    raise exception 'invalid decision: %', p_decision;
  end if;

  if p_decision = 'reject' then
    update public.handoff_request
      set status = 'rejected', reviewed_by = v_actor, reviewed_at = now()
      where id = p_request returning * into v_req;
    return v_req;
  end if;

  -- approve: create the real cross-department hand-off (stamped to the reviewing boss so the
  -- existing handoff semantics/audit hold), then link it back to the request.
  insert into public.handoff
    (org_id, project_id, from_department_id, to_department_id, target_task_id,
     kind, status, title, note, created_by)
  values
    (v_req.org_id, v_req.project_id, v_req.from_department_id, v_req.to_department_id, v_req.task_id,
     v_req.kind, 'pending', v_req.title, coalesce(nullif(p_note, ''), v_req.note), v_actor)
  returning id into v_handoff;

  update public.handoff_request
    set status = 'approved', reviewed_by = v_actor, reviewed_at = now(),
        resulting_handoff_id = v_handoff
    where id = p_request returning * into v_req;

  insert into public.activity (org_id, scope, scope_id, actor_id, type, payload)
    values (v_req.org_id, 'handoff', v_handoff, v_actor, 'created',
            jsonb_build_object('handoff', v_req.title, 'via', 'request'));

  return v_req;
end $$;
revoke all on function public.review_handoff_request(uuid, text, text) from public, anon;
grant execute on function public.review_handoff_request(uuid, text, text) to authenticated;

-- ---- request submitted -> the requester's-department bosses (the approvers) ----
create or replace function public.handoff_request_notify_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_to text := (select name from public.department where id = new.to_department_id);
  r record;
begin
  for r in
    select distinct dm.profile_id
    from public.department_member dm
    where dm.department_id = new.from_department_id and dm.dept_role in ('owner','pm')
  loop
    if r.profile_id is distinct from new.requested_by
       and public.notif_wants_in_app(r.profile_id, 'handoff') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, r.profile_id, new.requested_by, 'handoff', null, new.id,
                public.notif_name(new.requested_by) || ' requested a redirect to ' || v_to || ': ' || new.title,
                false);
    end if;
  end loop;
  return new;
end $$;
create trigger handoff_request_notify_ai after insert on public.handoff_request
  for each row execute function public.handoff_request_notify_created();

-- ---- request reviewed -> the requester ----
create or replace function public.handoff_request_notify_reviewed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_type public.notification_type;
  v_verb text;
begin
  if new.status is distinct from old.status and new.status in ('approved','rejected') then
    v_type := (case new.status when 'approved' then 'approved' else 'rejected' end)::public.notification_type;
    v_verb := case new.status
      when 'approved' then ' approved your redirect request: '
      else ' rejected your redirect request: ' end;
    if new.requested_by is not null and new.requested_by is distinct from new.reviewed_by
       and public.notif_wants_in_app(new.requested_by, v_type) then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, new.requested_by, new.reviewed_by, v_type, null, new.id,
                public.notif_name(new.reviewed_by) || v_verb || new.title, false);
    end if;
  end if;
  return new;
end $$;
create trigger handoff_request_notify_au after update on public.handoff_request
  for each row execute function public.handoff_request_notify_reviewed();

-- trigger-only functions: no client role needs EXECUTE (they run as owner via the trigger)
revoke execute on function
  public.handoff_request_notify_created(), public.handoff_request_notify_reviewed()
from public, anon, authenticated;

-- ---- light up Realtime for the boss's review queue (RLS still gates the stream) ----
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'handoff_request') then
    alter publication supabase_realtime add table public.handoff_request;
  end if;
end $$;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- CREATE TABLE handoff_request (
   --   id UUID, org_id UUID, project_id Nullable(UUID), from_department_id UUID, to_department_id UUID,
   --   task_id Nullable(UUID), kind Enum8('handoff'=1,'approval'=2), title String, note Nullable(String),
   --   status Enum8('pending'=1,'approved'=2,'rejected'=3), requested_by Nullable(UUID),
   --   reviewed_by Nullable(UUID), resulting_handoff_id Nullable(UUID),
   --   created_at DateTime64(3), reviewed_at Nullable(DateTime64(3))
   -- ) ENGINE = ReplacingMergeTree(created_at) ORDER BY (from_department_id, status, id);
   -- The review RPC, RLS, notification routing, and realtime publication are Postgres-only;
   -- in a ClickHouse pipeline approval + hand-off creation run application-side. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   alter publication supabase_realtime drop table public.handoff_request;
   drop trigger if exists handoff_request_notify_au on public.handoff_request;
   drop trigger if exists handoff_request_notify_ai on public.handoff_request;
   drop function if exists public.handoff_request_notify_reviewed();
   drop function if exists public.handoff_request_notify_created();
   drop function if exists public.review_handoff_request(uuid, text, text);
   drop policy if exists handoff_request_insert on public.handoff_request;
   drop policy if exists handoff_request_select on public.handoff_request;
   drop table if exists public.handoff_request; */
