-- 17_command_palette_search.sql
-- The command-palette-live-search design gap: a single RPC the ⌘K palette calls to
-- search across projects / tasks / departments / people / hand-offs. SECURITY INVOKER
-- (not DEFINER) so every row returned is already RLS-scoped to the caller — a member
-- only sees tasks in their workstreams, etc. Returns a flat, grouped-by-kind shape the
-- palette renders directly. Additive: one read-only function.

-- Postgres (runs):
create or replace function public.search_everything(p_q text)
returns table (kind text, id uuid, ref text, title text, subtitle text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || trim(coalesce(p_q, '')) || '%' as like, trim(coalesce(p_q, '')) as raw)
  (select 'project'::text, p.id, p.key, p.name, p.key
     from public.project p, q
     where length(q.raw) >= 1 and (p.name ilike q.like or p.key ilike q.like)
     order by p.name limit 6)
  union all
  (select 'task'::text, t.id, t.key, t.title, t.key
     from public.task t, q
     where length(q.raw) >= 1 and (t.title ilike q.like or t.key ilike q.like)
     order by t.title limit 6)
  union all
  (select 'department'::text, d.id, d.name, d.name, d.description
     from public.department d, q
     where length(q.raw) >= 1 and d.name ilike q.like
     order by d.name limit 6)
  union all
  (select 'people'::text, pr.id, pr.id::text, coalesce(nullif(pr.full_name, ''), pr.email), pr.email
     from public.profile pr, q
     where length(q.raw) >= 1 and (pr.full_name ilike q.like or pr.email ilike q.like)
     order by coalesce(nullif(pr.full_name, ''), pr.email) limit 6)
  union all
  (select 'handoff'::text, h.id, h.id::text, h.title, null::text
     from public.handoff h, q
     where length(q.raw) >= 1 and h.title ilike q.like
     order by h.created_at desc limit 6);
$$;
revoke all on function public.search_everything(text) from public, anon;
grant execute on function public.search_everything(text) to authenticated;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- SELECT 'project' AS kind, id, key AS ref, name AS title FROM project WHERE positionCaseInsensitive(name, {q}) > 0
   -- UNION ALL ...  (per-source SELECTs; ranking via positionCaseInsensitive / ngram indexes).
   -- RLS scoping is applied in the query layer (WHERE org_id = ...), not by the engine. */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop function if exists public.search_everything(text); */
