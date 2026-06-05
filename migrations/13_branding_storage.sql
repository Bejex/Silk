-- 13_branding_storage.sql
-- Organization branding: a Supabase Storage bucket for the workspace logo
-- (Orbit Logo Upload design). The upload control writes the file here, then
-- saves the resulting public URL to organization.logo_url (column already
-- exists since migration 3). Path convention: org/<org_id>/logo.<ext>.
-- Public read so the mark renders on login + invites; admin-only writes.
-- Additive + non-destructive. See docs/design-gaps/logo-storage.md.

-- Postgres (runs):

insert into storage.buckets (id, name, public)
values ('branding', 'branding', true)
on conflict (id) do nothing;

-- public read (bucket is public; serves logo on unauthenticated surfaces)
create policy "branding public read" on storage.objects for select
  using (bucket_id = 'branding');

-- only workspace admins may add / replace / remove branding objects
create policy "branding admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'branding' and public.is_admin());

create policy "branding admin update" on storage.objects for update to authenticated
  using      (bucket_id = 'branding' and public.is_admin())
  with check (bucket_id = 'branding' and public.is_admin());

create policy "branding admin delete" on storage.objects for delete to authenticated
  using      (bucket_id = 'branding' and public.is_admin());

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — Supabase Storage buckets and storage.objects RLS are Postgres/Supabase-only. */

/* DOWN (reference only — DO NOT UNCOMMENT; deleting storage needs explicit approval):
   drop policy if exists "branding admin delete" on storage.objects;
   drop policy if exists "branding admin update" on storage.objects;
   drop policy if exists "branding admin insert" on storage.objects;
   drop policy if exists "branding public read"  on storage.objects;
   -- delete from storage.buckets where id = 'branding';  -- only if empty */
