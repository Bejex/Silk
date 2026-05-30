# Design gap — Organization logo storage

**Design:** `Orbit Logo Upload.html` (compact 5-state control in Users Admin → Organization).
**Status:** UI implemented; persistence wired to Supabase Storage (migration `13_branding_storage.sql`) + the existing `organization.logo_url` column.

## What the design assumed
Five states (empty / drag-over / uploaded / uploading / error), PNG·SVG, square, ≤ 1 MB, with the note: *"Storage wires to Supabase Storage once approved."* No bucket or persistence path was specified.

## What we built
- A `branding` Storage bucket (`public = true`) with `storage.objects` policies: public read; **admin-only** insert/update/delete.
- Path convention: `org/<org_id>/logo.<ext>`.
- `useUploadOrgLogo` — validates (PNG/SVG, ≤ 1 MB) client-side, uploads to `branding`, then writes the public URL to `organization.logo_url`.
- `useRemoveOrgLogo` — clears `organization.logo_url` (and best-effort removes the object).

## Contract / constraints
- **Accepted:** `image/png`, `image/svg+xml`; square; ≤ 1 MB. Validation is client-side in `LogoUpload.tsx`; mirror it server-side if this ever becomes untrusted input.
- **Square check** is advisory in the UI (the design enforces it visually); not enforced in Storage.
- `organization.logo_url` is the single source of truth read by the sidebar/login mark and `useOrg()`.

## Still missing (future work)
1. Server-side MIME/size/dimension validation (e.g., an edge function) for defense-in-depth.
2. Old-object cleanup on replace (currently overwrite-by-path or orphan).
3. SVG sanitization if logos can come from untrusted admins.
