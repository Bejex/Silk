-- Domain 5 — NEW TASKS (My Work + fuller boards)
-- id block 00000000-0000-4000-a005-...
-- org_id on every row; never set locked; explicit high keys to avoid collisions.

-- ============ WEB / Engineering workstream e042 (project c005) ============

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-901',
  'Wire CMS preview API to staging', 'Stand up the preview endpoint so Marketing can review draft pages before publish. Needs auth passthrough and cache-busting.',
  'doing', 'high', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', '00000000-0000-4000-a000-00000000b003', (now())::date, 1, now() - interval '6 days')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-902',
  'Fix layout shift on hero carousel', 'CLS spiking on the homepage hero. Reserve image dimensions and defer non-critical JS to keep Lighthouse green.',
  'review', 'med', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', '72d5983f-a8fd-438e-b465-269dea720734', (now() - interval '3 days')::date, 2, now() - interval '5 days 20 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-903',
  'Migrate blog routes to App Router', 'Port /blog and /blog/[slug] off the legacy pages dir. Preserve existing canonical URLs and 301 the old paths.',
  'todo', 'med', '72d5983f-a8fd-438e-b465-269dea720734', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', (now() + interval '5 days')::date, 3, now() - interval '5 days 6 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-904',
  'Add image CDN + responsive srcset', 'Route all media through the on-prem image proxy and generate srcset breakpoints. Cap largest asset at 1600px.',
  'doing', 'high', '72d5983f-a8fd-438e-b465-269dea720734', '00000000-0000-4000-a000-00000000b008', (now())::date, 4, now() - interval '4 days 18 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-905',
  'Build contact-form spam throttle', 'Add rate limiting and a hidden honeypot field to the contact form. Log rejected submissions for review.',
  'todo', 'low', '87ec869e-bc5f-4521-b23e-22d54e56129a', '00000000-0000-4000-a000-00000000b003', (now() + interval '5 days')::date, 5, now() - interval '4 days 4 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000006', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-906',
  'Set up Playwright smoke suite for launch', 'Cover homepage, blog, pricing, and contact flows. Gate the deploy on a green run in CI.',
  'todo', 'urgent', '87ec869e-bc5f-4521-b23e-22d54e56129a', '72d5983f-a8fd-438e-b465-269dea720734', (now() - interval '3 days')::date, 6, now() - interval '3 days 22 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000007', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-907',
  'Implement dark-mode token pass', 'Apply the Orbit dark token set across shell and marketing pages. Verify contrast ratios meet AA.',
  'done', 'med', '00000000-0000-4000-a000-00000000b010', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', null, 7, now() - interval '3 days 8 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000008', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-908',
  'Audit and fix broken anchor links', 'Crawl the staging build for 404 anchors and dead internal links ahead of the relaunch checklist.',
  'doing', 'med', '00000000-0000-4000-a000-00000000b008', '00000000-0000-4000-a000-00000000b003', (now())::date, 8, now() - interval '2 days 14 hours')
on conflict (id) do nothing;

-- dana (admin) on WEB Engineering — visible to her as admin
insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000009', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e042', 'WEB-909',
  'Sign off final launch checklist', 'Cross-department go/no-go review: confirm SEO, analytics, redirects, and legal footer are all in place.',
  'todo', 'high', '00000000-0000-4000-a000-00000000b001', '72d5983f-a8fd-438e-b465-269dea720734', (now() + interval '5 days')::date, 9, now() - interval '2 days 2 hours')
on conflict (id) do nothing;

-- ============ WEB / Marketing e040 + Design e041 (project c005) ============

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000a', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e040', 'WEB-940',
  'Draft launch-week email sequence', 'Three-email drip for the relaunch announcement. Coordinate send windows with the homepage go-live.',
  'doing', 'med', '00000000-0000-4000-a000-00000000b001', '00000000-0000-4000-a000-00000000b001', (now())::date, 10, now() - interval '5 days 2 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000b', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e041', 'WEB-960',
  'Finalize hero illustration set', 'Deliver the three hero variants in light and dark. Hand off optimized SVGs to Engineering for the carousel.',
  'review', 'med', '00000000-0000-4000-a000-00000000b004', '00000000-0000-4000-a000-00000000b004', (now() - interval '3 days')::date, 11, now() - interval '4 days 10 hours')
on conflict (id) do nothing;

-- admin1 (Design member) on Design workstream
insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000c', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c005', '00000000-0000-4000-a000-00000000e041', 'WEB-961',
  'Build icon export pipeline', 'Automate SVGO + sprite generation from the design library so icons stay in sync with the token set.',
  'todo', 'low', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', '00000000-0000-4000-a000-00000000b004', (now() + interval '5 days')::date, 12, now() - interval '3 days 16 hours')
on conflict (id) do nothing;

-- ============ ERP / Engineering workstream e053 (project c006) ============

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000d', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-901',
  'Write data-migration ETL for GL accounts', 'Map legacy general-ledger accounts to the new ERP chart of accounts. Build idempotent batch loader with row counts.',
  'doing', 'urgent', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', '00000000-0000-4000-a000-00000000b003', (now())::date, 13, now() - interval '6 days 3 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000e', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-902',
  'Build reconciliation report job', 'Nightly job comparing migrated balances against source-of-truth extracts. Flag deltas above tolerance.',
  'todo', 'high', '72d5983f-a8fd-438e-b465-269dea720734', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', (now() - interval '3 days')::date, 14, now() - interval '5 days 12 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000000f', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-903',
  'Harden API gateway rate limits', 'ERP sync endpoints are getting hammered during cutover dry-runs. Add per-client throttling and backpressure.',
  'review', 'high', '87ec869e-bc5f-4521-b23e-22d54e56129a', '72d5983f-a8fd-438e-b465-269dea720734', (now())::date, 15, now() - interval '4 days 9 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000010', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-904',
  'Containerize ERP worker pool', 'Move the background workers into the Compose stack with health checks and graceful shutdown on SIGTERM.',
  'done', 'med', '87ec869e-bc5f-4521-b23e-22d54e56129a', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', null, 16, now() - interval '4 days 1 hour')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000011', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-905',
  'Document cutover rollback runbook', 'Step-by-step rollback for a failed cutover: restore snapshot, re-point clients, verify integrity.',
  'todo', 'med', '00000000-0000-4000-a000-00000000b008', '00000000-0000-4000-a000-00000000b003', (now() + interval '5 days')::date, 17, now() - interval '3 days 5 hours')
on conflict (id) do nothing;

-- admin2 (no dept) — visible as admin; ERP Engineering
insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000012', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-906',
  'Review infra capacity for cutover weekend', 'Confirm DB connection pool, disk headroom, and backup windows can absorb the migration load.',
  'todo', 'high', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', '00000000-0000-4000-a000-00000000b003', (now() - interval '3 days')::date, 18, now() - interval '2 days 20 hours')
on conflict (id) do nothing;

-- shareholder1 — visible as shareholder; governance-flavored task on ERP
insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000013', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c006', '00000000-0000-4000-a000-00000000e053', 'ERP-907',
  'Approve cutover go/no-go criteria', 'Sign off the measurable exit criteria for the migration before the cutover window is locked. @[[b461dce5-3867-4c73-aa70-1b2bdbc60fda]] please confirm.',
  'todo', 'med', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', (now() + interval '5 days')::date, 19, now() - interval '1 day 18 hours')
on conflict (id) do nothing;

-- ============ TOOLX / Security workstream e004 (project c001) ============

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000014', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-901',
  'Run threat model for Tool X integration', 'STRIDE pass on the new vendor integration. Capture data flows crossing the trust boundary and required controls.',
  'doing', 'high', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', '00000000-0000-4000-a000-00000000b006', (now())::date, 20, now() - interval '6 days 1 hour')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000015', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-902',
  'Review SSO/SAML config hardening', 'Validate ACS URLs, signed assertions, and clock-skew tolerance. Disable IdP-initiated flow if not required.',
  'review', 'high', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', '00000000-0000-4000-a000-00000000b006', (now() - interval '3 days')::date, 21, now() - interval '5 days 7 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000016', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-903',
  'Scope least-privilege service account', 'Define the minimal scopes Tool X needs for API access. No broad admin grant; document each scope rationale.',
  'todo', 'med', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', (now())::date, 22, now() - interval '4 days 13 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000017', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-904',
  'Pen-test the staging integration', 'Time-boxed test against the staging connector. Focus on auth bypass, SSRF, and secret leakage paths.',
  'todo', 'urgent', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', '00000000-0000-4000-a000-00000000b006', (now() - interval '3 days')::date, 23, now() - interval '3 days 11 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000018', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-905',
  'Configure audit-log forwarding', 'Forward Tool X auth and admin events to the SIEM. Confirm retention and alert rules fire on privilege change.',
  'doing', 'med', '21642317-9162-4aec-be6d-1d2b9e6d9461', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', (now())::date, 24, now() - interval '2 days 16 hours')
on conflict (id) do nothing;

insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-000000000019', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-906',
  'Draft data-handling DPIA section', 'Document what PII Tool X touches and where it rests. Feed into the Legal workstream review. @[[846b262c-6325-4dfa-ac07-cec6a95bb7ca]] to cross-check infra notes.',
  'todo', 'low', '21642317-9162-4aec-be6d-1d2b9e6d9461', '00000000-0000-4000-a000-00000000b006', null, 25, now() - interval '1 day 9 hours')
on conflict (id) do nothing;

-- shareholder2 — visible as shareholder; governance task on TOOLX Security
insert into public.task (id, org_id, project_id, project_department_id, key, title, description, status, priority, assignee_id, reporter_id, due_date, position, created_at)
values ('00000000-0000-4000-a005-00000000001a', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-00000000c001', '00000000-0000-4000-a000-00000000e004', 'TOOLX-907',
  'Approve residual-risk acceptance', 'Review the security findings summary and formally accept or reject residual risk before rollout.',
  'todo', 'high', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', (now() + interval '5 days')::date, 26, now() - interval '20 hours')
on conflict (id) do nothing;