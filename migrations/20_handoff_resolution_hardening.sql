-- 20_handoff_resolution_hardening.sql
-- Adversarial-review fixes for the notification routing + hand-off resolution paths:
--   1. handoff_notify_created: only set action=true (inline Accept/Decline) for APPROVAL
--      gates. A plain 'handoff' is a transfer of responsibility with no approve/reject
--      semantics (matches the Hand-off Inbox's canAct = kind='approval'), so its
--      notification must not offer resolve actions.
--   2. resolve_handoff: make it idempotent — refuse to re-decide an already-resolved gate.
--      Without this, in a multi-boss department Boss B's still-unread notification could
--      flip Boss A's approved gate to rejected (and re-run the unlock logic), corrupting
--      the audit trail + task.locked state. Also a same-user double-click race.
--   3. comment_notify_mentions: tighten the mention-token regex to the canonical UUID
--      shape so a malformed 36-char hex/hyphen run can't fail the ::uuid cast and abort
--      the whole comment INSERT (the trigger runs in the comment's transaction).
-- Additive: re-creates three functions; no schema change.

-- Postgres (runs):

-- 1) only approval gates get the inline Accept/Decline action
create or replace function public.handoff_notify_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_to   text := (select name from public.department where id = new.to_department_id);
  v_kind text := case when new.kind = 'approval'
                      then 'requested approval from ' else 'requested a hand-off to ' end;
  r record;
begin
  for r in
    select distinct dm.profile_id
    from public.department_member dm
    where dm.department_id = new.to_department_id and dm.dept_role in ('owner','pm')
  loop
    if r.profile_id is distinct from new.created_by
       and public.notif_wants_in_app(r.profile_id, 'handoff') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, r.profile_id, new.created_by, 'handoff', 'handoff', new.id,
                public.notif_name(new.created_by) || ' ' || v_kind || v_to || ': ' || new.title,
                new.kind = 'approval');
    end if;
  end loop;
  return new;
end $$;

-- 2) idempotent hand-off resolution (re-created from 9_views_rpcs.sql + a status guard)
create or replace function public.resolve_handoff(p_handoff uuid, p_decision text, p_note text default null)
returns public.handoff language plpgsql security definer set search_path = '' as $$
declare v_h public.handoff; v_status public.handoff_status; v_actor uuid := public.current_profile_id();
begin
  select * into v_h from public.handoff where id = p_handoff;
  if v_h.id is null then raise exception 'hand-off not found'; end if;
  if not (public.is_admin() or public.is_dept_boss(v_h.to_department_id)) then
    raise exception 'only the target department boss can resolve this hand-off';
  end if;
  -- already-decided gates cannot be re-decided (protects the audit trail + lock state)
  if v_h.status in ('approved','rejected','changes_requested') then
    raise exception 'hand-off already resolved (%)', v_h.status;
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

-- 3) canonical-UUID mention token so a malformed capture can't abort the comment INSERT
create or replace function public.comment_notify_mentions()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_pid uuid;
begin
  for v_pid in
    select distinct (regexp_matches(
      new.body,
      '@\[\[([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\]\]',
      'g'))[1]::uuid
  loop
    if v_pid is distinct from new.author_id
       and exists (select 1 from public.profile p where p.id = v_pid and p.org_id = new.org_id)
       and public.notif_wants_in_app(v_pid, 'mention') then
      insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
        values (new.org_id, v_pid, new.author_id, 'mention', 'task', new.task_id,
                public.notif_name(new.author_id) || ' mentioned you in a comment', false);
    end if;
  end loop;
  return new;
end $$;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — trigger/RPC hardening is Postgres-only. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- restore handoff_notify_created (action=true) from migration 16,
   -- resolve_handoff (no status guard) from migration 9,
   -- comment_notify_mentions (loose [0-9a-fA-F-]{36} regex) from migration 16. */
