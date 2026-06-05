-- DOMAIN 6 — MEETINGS

-- =========================================================================
-- SCHEDULED (future) meetings
-- =========================================================================

-- m001: TOOLX rollout kickoff (in 3 hours), project + TOOLX channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000001',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'scheduled',
  '75d8998e-6ec4-4643-971e-ec28b9991bd8',
  '00000000-0000-4000-a000-00000000c001',
  'Tool X rollout kickoff',
  E'1. Confirm phased rollout timeline\n2. Security sign-off blockers (TOOLX-12)\n3. Procurement license count\n4. Owner per workstream',
  false,
  now() + interval '3 hours',
  now() + interval '3 hours' + interval '45 minutes',
  '00000000-0000-4000-a000-00000000b001',
  now() - interval '2 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000001','00000000-0000-4000-a000-00000000b001','host','accepted', now() - interval '2 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000001','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','participant','accepted', now() - interval '47 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000001','ecdac319-fee9-43fd-bd04-82823d6f5d75','participant','invited', now() - interval '47 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000001','846b262c-6325-4dfa-ac07-cec6a95bb7ca','participant','accepted', now() - interval '46 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000001','b461dce5-3867-4c73-aa70-1b2bdbc60fda','participant','declined', now() - interval '40 hours')
  on conflict (meeting_id, profile_id) do nothing;

-- m002: Website relaunch design review (in 1 day), project + WEB channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000002',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'scheduled',
  'b5e51477-0486-4b91-8459-4f563ffae71b',
  '00000000-0000-4000-a000-00000000c005',
  'Website relaunch — design + eng sync',
  E'1. Final homepage comps review\n2. Component handoff to Engineering (WEB-146)\n3. CMS migration cutover date\n4. Open accessibility items',
  false,
  now() + interval '1 day',
  now() + interval '1 day' + interval '45 minutes',
  '00000000-0000-4000-a000-00000000b001',
  now() - interval '30 hours'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000002','00000000-0000-4000-a000-00000000b001','host','accepted', now() - interval '30 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000002','846b262c-6325-4dfa-ac07-cec6a95bb7ca','participant','accepted', now() - interval '29 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000002','00000000-0000-4000-a000-00000000b004','participant','accepted', now() - interval '29 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000002','cc5a2290-8676-41c5-a54a-3d1adb5b587b','participant','invited', now() - interval '28 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000002','72d5983f-a8fd-438e-b465-269dea720734','participant','invited', now() - interval '28 hours')
  on conflict (meeting_id, profile_id) do nothing;

-- m003: ERP migration steering (in 4 days), project + ERP channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000003',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'scheduled',
  'dcbd009f-b64f-4d57-920b-2213b67f1f09',
  '00000000-0000-4000-a000-00000000c006',
  'ERP migration steering committee',
  E'1. Data migration dry-run results (ERP-44)\n2. Finance reconciliation plan\n3. Go/no-go criteria for cutover weekend\n4. Rollback owner + comms',
  true,
  now() + interval '4 days',
  now() + interval '4 days' + interval '45 minutes',
  '00000000-0000-4000-a000-00000000b002',
  now() - interval '20 hours'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000003','00000000-0000-4000-a000-00000000b002','host','accepted', now() - interval '20 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000003','b461dce5-3867-4c73-aa70-1b2bdbc60fda','participant','accepted', now() - interval '19 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000003','ebec9b74-622d-4194-9e7d-b18971376e75','participant','invited', now() - interval '19 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000003','cc5a2290-8676-41c5-a54a-3d1adb5b587b','participant','accepted', now() - interval '18 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000003','043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c','participant','declined', now() - interval '12 hours')
  on conflict (meeting_id, profile_id) do nothing;

-- m004: Office relocation logistics (in 2 days), project + RELO channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000004',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'scheduled',
  'd8ebdc9c-218e-482b-924f-a57049fc45e1',
  '00000000-0000-4000-a000-00000000c002',
  'Office relocation — week-of logistics',
  E'1. Moving vendor confirmation (RELO-2)\n2. Floor plan + desk assignments\n3. Facilities access badges\n4. Network/IT cutover at new site',
  false,
  now() + interval '2 days',
  now() + interval '2 days' + interval '45 minutes',
  '00000000-0000-4000-a000-00000000b005',
  now() - interval '15 hours'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000004','00000000-0000-4000-a000-00000000b005','host','accepted', now() - interval '15 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000004','00000000-0000-4000-a000-00000000b007','participant','accepted', now() - interval '14 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000004','00000000-0000-4000-a000-00000000b009','participant','accepted', now() - interval '14 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000004','21642317-9162-4aec-be6d-1d2b9e6d9461','participant','invited', now() - interval '13 hours')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000004','87ec869e-bc5f-4521-b23e-22d54e56129a','participant','invited', now() - interval '13 hours')
  on conflict (meeting_id, profile_id) do nothing;

-- =========================================================================
-- LIVE huddle
-- =========================================================================

-- m005: Engineering quick huddle (live now), Engineering dept channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, started_at, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000005',
  '00000000-0000-4000-a000-000000000001',
  'huddle', 'live',
  '7307e29e-0edc-43bc-9a8d-e99ba2b4f756',
  null,
  'Eng huddle — WEB-146 handoff',
  null,
  false,
  now() - interval '12 minutes',
  'cc5a2290-8676-41c5-a54a-3d1adb5b587b',
  now() - interval '12 minutes'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000005','cc5a2290-8676-41c5-a54a-3d1adb5b587b','host','admitted', now() - interval '12 minutes', now() - interval '12 minutes')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000005','72d5983f-a8fd-438e-b465-269dea720734','participant','admitted', now() - interval '11 minutes', now() - interval '11 minutes')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000005','87ec869e-bc5f-4521-b23e-22d54e56129a','participant','admitted', now() - interval '9 minutes', now() - interval '9 minutes')
  on conflict (meeting_id, profile_id) do nothing;

-- =========================================================================
-- ENDED (past) meetings
-- =========================================================================

-- m006: ISO certification audit prep (ended ~2 days ago), ISO project + channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000006',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'ended',
  '98feff3f-6647-4e3e-8315-79e2d8ac9c29',
  '00000000-0000-4000-a000-00000000c004',
  'ISO 27001 — audit prep walkthrough',
  E'1. Evidence collection status (ISO-1)\n2. Control gaps from gap analysis\n3. Auditor schedule\n4. Owner assignments',
  false,
  now() - interval '2 days' - interval '5 minutes',
  now() - interval '2 days' + interval '45 minutes',
  now() - interval '2 days',
  now() - interval '2 days' + interval '40 minutes',
  E'Recap: Quality + Operations walked the auditor checklist. 7 of 9 controls have evidence attached; 2 remaining (access review log, encryption-at-rest policy) owned by Security, due Friday. Operations to upload the incident-response runbook. Auditor on-site confirmed for next Tuesday. No blockers, but evidence freeze starts Monday EOD.',
  '00000000-0000-4000-a000-00000000b004',
  now() - interval '5 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000006','00000000-0000-4000-a000-00000000b004','host','admitted', now() - interval '2 days' - interval '2 minutes', now() - interval '2 days' + interval '40 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000006','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','participant','admitted', now() - interval '2 days', now() - interval '2 days' + interval '40 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000006','ecdac319-fee9-43fd-bd04-82823d6f5d75','participant','accepted', now() - interval '2 days' + interval '1 minute', now() - interval '2 days' + interval '40 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000006','00000000-0000-4000-a000-00000000b005','participant','accepted', now() - interval '2 days' + interval '3 minutes', now() - interval '2 days' + interval '38 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;

-- m007: Security vuln triage (huddle, ended ~3 days ago), Security dept channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000007',
  '00000000-0000-4000-a000-000000000001',
  'huddle', 'ended',
  'a7251032-0038-45b7-82b5-ef04b5f6a2ca',
  null,
  'Security — vuln triage huddle',
  null,
  false,
  now() - interval '3 days',
  now() - interval '3 days' + interval '28 minutes',
  E'Recap: Triaged the weekly scan. One high-severity finding on the staging gateway downgraded to medium after confirming it is not internet-facing. Patch window scheduled for Thursday night. member2 to file the tracking task and link it to TOOLX-12 security sign-off.',
  'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5',
  now() - interval '3 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000007','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','host','admitted', now() - interval '3 days', now() - interval '3 days' + interval '28 minutes', now() - interval '3 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000007','ecdac319-fee9-43fd-bd04-82823d6f5d75','participant','admitted', now() - interval '3 days' + interval '1 minute', now() - interval '3 days' + interval '28 minutes', now() - interval '3 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000007','21642317-9162-4aec-be6d-1d2b9e6d9461','participant','admitted', now() - interval '3 days' + interval '2 minutes', now() - interval '3 days' + interval '25 minutes', now() - interval '3 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000007','00000000-0000-4000-a000-00000000b006','participant','admitted', now() - interval '3 days' + interval '1 minute', now() - interval '3 days' + interval '28 minutes', now() - interval '3 days')
  on conflict (meeting_id, profile_id) do nothing;

-- m008: New hire onboarding sync (ended ~4 days ago), ONB project + channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000008',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'ended',
  '4588a26f-b3aa-4347-9c3f-0dfabec83ab6',
  '00000000-0000-4000-a000-00000000c003',
  'New hire onboarding — process sync',
  E'1. Day-1 IT provisioning checklist (ONB-2)\n2. HR paperwork flow\n3. Mentor assignments\n4. Feedback from last cohort',
  false,
  now() - interval '4 days' - interval '3 minutes',
  now() - interval '4 days' + interval '45 minutes',
  now() - interval '4 days',
  now() - interval '4 days' + interval '35 minutes',
  E'Recap: IT confirmed laptop + accounts can be ready by day 1 if the offer-accepted trigger fires 5 business days out. HR to standardize the welcome packet and move signatures to the portal. Mentor pairing list to be finalized by mira. Next cohort starts in two weeks.',
  '00000000-0000-4000-a000-00000000b004',
  now() - interval '6 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000008','00000000-0000-4000-a000-00000000b004','host','admitted', now() - interval '4 days' - interval '1 minute', now() - interval '4 days' + interval '35 minutes', now() - interval '6 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000008','00000000-0000-4000-a000-00000000b005','participant','admitted', now() - interval '4 days', now() - interval '4 days' + interval '35 minutes', now() - interval '6 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000008','846b262c-6325-4dfa-ac07-cec6a95bb7ca','participant','accepted', now() - interval '4 days' + interval '2 minutes', now() - interval '4 days' + interval '35 minutes', now() - interval '6 days')
  on conflict (meeting_id, profile_id) do nothing;

-- m009: Website relaunch retro (ended ~6 days ago), WEB project + channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-000000000009',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'ended',
  'b5e51477-0486-4b91-8459-4f563ffae71b',
  '00000000-0000-4000-a000-00000000c005',
  'Website relaunch — sprint retro',
  E'1. What went well last sprint\n2. Carryover items (WEB-150)\n3. Eng/Design handoff friction\n4. Next sprint goals',
  false,
  now() - interval '6 days' - interval '4 minutes',
  now() - interval '6 days' + interval '45 minutes',
  now() - interval '6 days',
  now() - interval '6 days' + interval '42 minutes',
  E'Recap: Team agreed the new comp-to-code workflow cut handoff time roughly in half. Carryover: responsive nav (WEB-150) and the blog template. Friction point was late copy delivery from Marketing — dana to lock copy two days before build starts. Next sprint focuses on the CMS migration and perf budget.',
  '00000000-0000-4000-a000-00000000b001',
  now() - interval '8 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000009','00000000-0000-4000-a000-00000000b001','host','admitted', now() - interval '6 days' - interval '2 minutes', now() - interval '6 days' + interval '42 minutes', now() - interval '8 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000009','846b262c-6325-4dfa-ac07-cec6a95bb7ca','participant','admitted', now() - interval '6 days', now() - interval '6 days' + interval '42 minutes', now() - interval '8 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000009','72d5983f-a8fd-438e-b465-269dea720734','participant','accepted', now() - interval '6 days' + interval '1 minute', now() - interval '6 days' + interval '42 minutes', now() - interval '8 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-000000000009','00000000-0000-4000-a000-00000000b004','participant','accepted', now() - interval '6 days' + interval '1 minute', now() - interval '6 days' + interval '42 minutes', now() - interval '8 days')
  on conflict (meeting_id, profile_id) do nothing;

-- m010: Design critique (huddle, ended ~5 days ago), Design dept channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-00000000000a',
  '00000000-0000-4000-a000-000000000001',
  'huddle', 'ended',
  '998577c5-071c-40b0-ab2b-69d83708b699',
  null,
  'Design critique — homepage hero',
  null,
  false,
  now() - interval '5 days',
  now() - interval '5 days' + interval '32 minutes',
  E'Recap: Reviewed three hero directions. Group landed on the editorial layout with the muted palette. admin1 to tighten spacing tokens and ship the updated component. Revisit motion treatment once copy is final.',
  '00000000-0000-4000-a000-00000000b004',
  now() - interval '5 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000a','00000000-0000-4000-a000-00000000b004','host','admitted', now() - interval '5 days', now() - interval '5 days' + interval '32 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000a','846b262c-6325-4dfa-ac07-cec6a95bb7ca','participant','admitted', now() - interval '5 days' + interval '1 minute', now() - interval '5 days' + interval '32 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000a','00000000-0000-4000-a000-00000000b001','participant','admitted', now() - interval '5 days' + interval '2 minutes', now() - interval '5 days' + interval '30 minutes', now() - interval '5 days')
  on conflict (meeting_id, profile_id) do nothing;

-- m011: TOOLX procurement + legal review (ended ~7 days ago), TOOLX project + channel
insert into public.meeting (id, org_id, kind, status, conversation_id, project_id, title, agenda, require_lobby, scheduled_start, scheduled_end, started_at, ended_at, notes, created_by, created_at)
values (
  '00000000-0000-4000-a006-00000000000b',
  '00000000-0000-4000-a000-000000000001',
  'scheduled', 'ended',
  '75d8998e-6ec4-4643-971e-ec28b9991bd8',
  '00000000-0000-4000-a000-00000000c001',
  'Tool X — procurement + legal review',
  E'1. Vendor MSA redlines (TOOLX-9)\n2. License tier + seat count\n3. Data processing addendum\n4. Budget approval path',
  true,
  now() - interval '7 days' - interval '5 minutes',
  now() - interval '7 days' + interval '45 minutes',
  now() - interval '7 days',
  now() - interval '7 days' + interval '38 minutes',
  E'Recap: Legal accepted vendor MSA with two redlines on liability cap and data residency; sent back same day. Procurement to confirm enterprise tier at 120 seats. Finance approved budget pending the final addendum. Security sign-off (TOOLX-12) still the gating item for rollout.',
  '00000000-0000-4000-a000-00000000b007',
  now() - interval '9 days'
) on conflict (id) do nothing;

insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000b','00000000-0000-4000-a000-00000000b007','host','admitted', now() - interval '7 days' - interval '2 minutes', now() - interval '7 days' + interval '38 minutes', now() - interval '9 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000b','00000000-0000-4000-a000-00000000b009','participant','admitted', now() - interval '7 days', now() - interval '7 days' + interval '38 minutes', now() - interval '9 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000b','043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c','participant','accepted', now() - interval '7 days' + interval '1 minute', now() - interval '7 days' + interval '38 minutes', now() - interval '9 days')
  on conflict (meeting_id, profile_id) do nothing;
insert into public.meeting_participant (org_id, meeting_id, profile_id, role, invite_status, joined_at, left_at, created_at) values
  ('00000000-0000-4000-a000-000000000001','00000000-0000-4000-a006-00000000000b','ebec9b74-622d-4194-9e7d-b18971376e75','participant','accepted', now() - interval '7 days' + interval '2 minutes', now() - interval '7 days' + interval '36 minutes', now() - interval '9 days')
  on conflict (meeting_id, profile_id) do nothing;