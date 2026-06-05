-- 40_profile_phone.sql
-- Adds an optional phone number to profiles + seeds demo numbers for the seeded
-- Northwind demo people (migration 10), so the Departments members directory shows
-- realistic contact info immediately. Additive + non-destructive: the column is
-- nullable, and each seed UPDATE only fills rows where phone is still null (idempotent).

-- Postgres (runs)
alter table public.profile add column if not exists phone text;

update public.profile set phone = '+1 (555) 201-0001' where id = '00000000-0000-4000-a000-00000000b001' and phone is null;
update public.profile set phone = '+1 (555) 201-0002' where id = '00000000-0000-4000-a000-00000000b002' and phone is null;
update public.profile set phone = '+1 (555) 201-0003' where id = '00000000-0000-4000-a000-00000000b003' and phone is null;
update public.profile set phone = '+1 (555) 201-0004' where id = '00000000-0000-4000-a000-00000000b004' and phone is null;
update public.profile set phone = '+1 (555) 201-0005' where id = '00000000-0000-4000-a000-00000000b005' and phone is null;
update public.profile set phone = '+1 (555) 201-0006' where id = '00000000-0000-4000-a000-00000000b006' and phone is null;
update public.profile set phone = '+1 (555) 201-0007' where id = '00000000-0000-4000-a000-00000000b007' and phone is null;
update public.profile set phone = '+1 (555) 201-0008' where id = '00000000-0000-4000-a000-00000000b008' and phone is null;
update public.profile set phone = '+1 (555) 201-0009' where id = '00000000-0000-4000-a000-00000000b009' and phone is null;
update public.profile set phone = '+1 (555) 201-0010' where id = '00000000-0000-4000-a000-00000000b010' and phone is null;

-- Rollback (down) — reference only, DO NOT UNCOMMENT:
-- alter table public.profile drop column if exists phone;

-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
-- ALTER TABLE profile ADD COLUMN phone Nullable(String);
-- ALTER TABLE profile UPDATE phone = '+1 (555) 201-0001' WHERE id = '00000000-0000-4000-a000-00000000b001' AND phone IS NULL;
-- (… one ALTER TABLE … UPDATE per seeded id b001..b010 …)
