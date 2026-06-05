-- ============================================================================
-- DOMAIN 2 — DMs & GROUPS  (id block 00000000-0000-4000-a002-...)
-- Idempotent: conversations/messages use literal UUIDs + on conflict (id) do nothing;
-- conversation_member uses on conflict (conversation_id, profile_id) do nothing.
-- Per conversation: insert conversation -> members -> messages (members exist first).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- DM 1 — owner1 (Eng OWNER) <-> pm1 (Eng PM)
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000001', '00000000-0000-4000-a000-000000000001', 'dm', null, 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '6 days')
on conflict (id) do nothing;

insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', '72d5983f-a8fd-438e-b465-269dea720734', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000001', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Did you get a chance to look at WEB-141? The Engineering workstream is showing as off_track on the portfolio dashboard.', now() - interval '6 days'),
  ('00000000-0000-4000-a002-100000000002', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', '72d5983f-a8fd-438e-b465-269dea720734', 'Yeah, the blocker is the Design hand-off. We can''t start the component build until mira approves the gate on WEB.', now() - interval '6 days' + interval '22 minutes'),
  ('00000000-0000-4000-a002-100000000003', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Makes sense. I''ll nudge her in the Design channel. Meanwhile can erik pick up the ERP-58 API refactor?', now() - interval '5 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000004', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', '72d5983f-a8fd-438e-b465-269dea720734', 'He''s got bandwidth after standup tomorrow. I''ll assign it and add a checklist for the migration steps.', now() - interval '5 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000005', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Perfect. Let''s also timebox the spike to 2 days so it doesn''t balloon.', now() - interval '3 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000006', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', '72d5983f-a8fd-438e-b465-269dea720734', 'Agreed. I moved WEB-146 to review — can you take a pass when you''re free?', now() - interval '1 day' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000007', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'On it this afternoon. Looks close.', now() - interval '8 hours'),
  ('00000000-0000-4000-a002-100000000008', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000001', '72d5983f-a8fd-438e-b465-269dea720734', 'Thanks — left two small comments, otherwise good to merge.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 2 — member1 (Eng MEMBER, claimed) <-> erik (Eng member, NW)  [UNREAD for member1]
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-000000000001', 'dm', null, '87ec869e-bc5f-4521-b23e-22d54e56129a', now() - interval '5 days')
on conflict (id) do nothing;

-- member1 left with NULL last_read_at so this DM shows unread for them
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '87ec869e-bc5f-4521-b23e-22d54e56129a', null),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-00000000b010', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000020', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-00000000b010', 'Hey, are you pairing on the ERP-58 refactor or should I just run with it solo?', now() - interval '5 days'),
  ('00000000-0000-4000-a002-100000000021', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '87ec869e-bc5f-4521-b23e-22d54e56129a', 'Let''s pair — I haven''t touched that part of the data layer. Tomorrow 10am work?', now() - interval '5 days' + interval '35 minutes'),
  ('00000000-0000-4000-a002-100000000022', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-00000000b010', 'Works. I''ll prep a branch and a rough checklist so we hit the ground running.', now() - interval '4 days' + interval '6 hours'),
  ('00000000-0000-4000-a002-100000000023', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '87ec869e-bc5f-4521-b23e-22d54e56129a', 'Nice. Did the staging seed ever get fixed? Last time the Finance workstream data was empty.', now() - interval '2 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000024', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-00000000b010', 'Tara re-ran it this morning, should be good now.', now() - interval '1 day' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000025', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000002', '00000000-0000-4000-a000-00000000b010', 'btw moved our pairing to 10:30, conflicts with the ERP standup otherwise', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 3 — owner2 (Security OWNER) <-> pm2 (Security PM)
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000003', '00000000-0000-4000-a000-000000000001', 'dm', null, 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '7 days')
on conflict (id) do nothing;

insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000040', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'TOOLX-12 is waiting on our security review gate. Can you start the threat model writeup today?', now() - interval '7 days'),
  ('00000000-0000-4000-a002-100000000041', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', 'Already drafting it. The vendor SOC 2 report came in clean, so the main risk is the SSO scope.', now() - interval '7 days' + interval '50 minutes'),
  ('00000000-0000-4000-a002-100000000042', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'Good. Loop amir in for the network segmentation bit — he owns that infra.', now() - interval '4 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000043', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', 'Done. He''ll attach the firewall diagram to the TOOLX files tab by EOD.', now() - interval '4 days' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000044', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'If the writeup holds up I''ll approve the gate Thursday and unblock the Legal hand-off.', now() - interval '2 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000045', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', 'Writeup is in review now. One open question on data residency I flagged for lena.', now() - interval '1 day' + interval '6 hours'),
  ('00000000-0000-4000-a002-100000000046', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000003', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'Approved the gate just now. Nice work — TOOLX can move forward.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 4 — member2 (Security MEMBER, claimed) <-> sam (Security owner, NW)
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000004', '00000000-0000-4000-a000-000000000001', 'dm', null, '00000000-0000-4000-a000-00000000b006', now() - interval '5 days')
on conflict (id) do nothing;

insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '00000000-0000-4000-a000-00000000b006', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '21642317-9162-4aec-be6d-1d2b9e6d9461', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000060', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '00000000-0000-4000-a000-00000000b006', 'Can you run the vuln scan on the ISO environment before Friday? Quality needs the report for the audit packet.', now() - interval '5 days'),
  ('00000000-0000-4000-a002-100000000061', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '21642317-9162-4aec-be6d-1d2b9e6d9461', 'Yep, kicking it off tonight so it doesn''t hit the daytime load. Should have results by Wednesday.', now() - interval '5 days' + interval '40 minutes'),
  ('00000000-0000-4000-a002-100000000062', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '00000000-0000-4000-a000-00000000b006', 'Great. Use the new baseline config — the old one was flagging a ton of false positives.', now() - interval '4 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000063', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '21642317-9162-4aec-be6d-1d2b9e6d9461', 'Will do. Scan finished — 3 mediums, nothing critical. Writing them up against ISO-2 now.', now() - interval '2 days' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000064', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '00000000-0000-4000-a000-00000000b006', 'Solid. Attach the raw output to the Quality workstream files so the auditors can see it.', now() - interval '1 day' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000065', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000004', '21642317-9162-4aec-be6d-1d2b9e6d9461', 'Uploaded. Marked ISO-2 ready for review.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 5 — dana (Marketing owner, claimed admin) <-> mira (Design owner, NW)
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-000000000001', 'dm', null, '00000000-0000-4000-a000-00000000b001', now() - interval '6 days')
on conflict (id) do nothing;

insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b001', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b004', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000080', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b001', 'The WEB relaunch landing copy is locked. When can Design hand over the hero mockups?', now() - interval '6 days'),
  ('00000000-0000-4000-a002-100000000081', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b004', 'Two variants ready — I''ll drop hero-v3-final.fig and the mobile crops into the WEB files tab.', now() - interval '6 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000082', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b001', 'Variant B is the one. The serif headline reads way better at mobile widths.', now() - interval '5 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000083', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b004', 'Agreed. I''ll mark WEB-141 ready and hand off to Engineering so owner1''s team can build it.', now() - interval '3 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000084', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b001', 'Perfect. Can you also export the social cut-downs for the launch campaign?', now() - interval '1 day' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000085', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b004', 'On it. 1080x1080 and a 9:16 story set, should be in the Marketing channel tonight.', now() - interval '11 hours'),
  ('00000000-0000-4000-a002-100000000086', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000005', '00000000-0000-4000-a000-00000000b001', 'You''re the best, thank you!', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 6 — admin1 (Design member, claimed) <-> admin2 (claimed, no dept)  [UNREAD for admin2]
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000006', '00000000-0000-4000-a000-000000000001', 'dm', null, '846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '4 days')
on conflict (id) do nothing;

-- admin2 left with NULL last_read_at so this DM shows unread for them
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', null)
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000100', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Did we ever finalize who owns creating the new departments for the Operations split?', now() - interval '4 days'),
  ('00000000-0000-4000-a002-100000000101', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', 'Admins only can create departments. Either of us can do it, but let''s confirm the names with tara first.', now() - interval '4 days' + interval '30 minutes'),
  ('00000000-0000-4000-a002-100000000102', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Right. I''ll ping her. Also the RELO project is off_track — Facilities keeps missing the gate.', now() - interval '3 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000103', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', 'I saw that on the portfolio dashboard. The Legal workstream looks like the real bottleneck though.', now() - interval '2 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000104', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Agreed. Lena''s a single point of failure there. Maybe we flag it to the shareholders.', now() - interval '1 day' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000105', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000006', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', 'Let''s raise it in the Dept Leads Sync group instead of going straight to governance.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- DM 7 — shareholder1 <-> shareholder2  (both claimed)
-- ---------------------------------------------------------------------------
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000007', '00000000-0000-4000-a000-000000000001', 'dm', null, 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', now() - interval '6 days')
on conflict (id) do nothing;

insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'ebec9b74-622d-4194-9e7d-b18971376e75', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000120', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'Two of six projects are off_track on the portfolio view this week. Should we pull a governance review forward?', now() - interval '6 days'),
  ('00000000-0000-4000-a002-100000000121', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'RELO and ERP. Both are stuck on hand-off gates, not on execution. The teams are moving fine.', now() - interval '6 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000122', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'That''s the pattern I keep seeing — cross-department gates are where time goes to die.', now() - interval '4 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000123', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'Exactly. The flow view makes the bottleneck obvious. Legal and Facilities are the recurring blockers.', now() - interval '3 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000124', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'Let''s ask the admins to staff a second Legal reviewer. Single-owner depts keep stalling the portfolio.', now() - interval '1 day' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000125', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'Agreed. I''ll add it to the agenda for the next portfolio review.', now() - interval '12 hours'),
  ('00000000-0000-4000-a002-100000000126', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000007', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'Good. The ERP health number should tick up once Finance signs off.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ===========================================================================
-- GROUP A — "TOOLX Launch War Room"
-- members: dana, admin2, owner1, pm1, member1, amir  (6)  created_by dana
-- ===========================================================================
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-000000000001', 'group', 'TOOLX Launch War Room', '00000000-0000-4000-a000-00000000b001', now() - interval '7 days')
on conflict (id) do nothing;

-- member1 left NULL (unread) so the group shows unread for them
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b001', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '72d5983f-a8fd-438e-b465-269dea720734', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '87ec869e-bc5f-4521-b23e-22d54e56129a', null),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b007', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000140', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b001', 'Spinning this up so we stop scattering TOOLX updates across six dept channels. Launch target is end of month.', now() - interval '7 days'),
  ('00000000-0000-4000-a002-100000000141', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b007', 'Good call. Finance and Procurement sign-off is done — PO is approved and the vendor contract is countersigned.', now() - interval '7 days' + interval '40 minutes'),
  ('00000000-0000-4000-a002-100000000142', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Engineering is staged for the integration work but we''re gated on the Security review (TOOLX-12).', now() - interval '6 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000143', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b007', 'Security threat model is in review with pm2''s team. I attached the network diagram to the TOOLX files tab.', now() - interval '6 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000144', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '72d5983f-a8fd-438e-b465-269dea720734', 'Once that gate clears, @[[87ec869e-bc5f-4521-b23e-22d54e56129a]] and erik can start the SSO wiring same day.', now() - interval '5 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000145', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', 'I''ll keep an eye on the gate from the admin side. Flag me if it sits more than a day.', now() - interval '5 days' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000146', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b001', 'HR/Training workstream: rollout deck and the internal comms email are drafted, ready when the date locks.', now() - interval '4 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000147', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Reminder the project is showing at_risk on the dashboard — it''s entirely the Security gate dragging the health score.', now() - interval '3 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000148', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b007', 'Update: sam ran the final config review, no blockers. Expecting approval tomorrow.', now() - interval '2 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000149', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '72d5983f-a8fd-438e-b465-269dea720734', 'Gate approved! Moving TOOLX-12 to done and unblocking the integration tasks now.', now() - interval '1 day' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000150', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b001', 'That should flip the project back to on_track. @[[cc5a2290-8676-41c5-a54a-3d1adb5b587b]] can your team confirm the rollout date so HR can lock comms?', now() - interval '6 hours'),
  ('00000000-0000-4000-a002-100000000151', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', 'cc5a2290-8676-41c5-a54a-3d1adb5b587b', 'Targeting the 27th. I''ll confirm in the daily standup once the staging deploy is green.', now() - interval '2 hours'),
  ('00000000-0000-4000-a002-100000000152', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '00000000-0000-4000-a000-00000000b007', 'Procurement side is fully closed out. Nothing else needed from Finance.', now() - interval '50 minutes'),
  ('00000000-0000-4000-a002-100000000153', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000008', '043a0ebf-27e1-495c-b4ae-e3bdf0c6bb9c', 'Great progress everyone. Let''s do a 15-min sync Friday to confirm go/no-go.', now() - interval '20 minutes')
on conflict (id) do nothing;

-- ===========================================================================
-- GROUP B — "Dept Leads Sync"
-- members: shareholder1, shareholder2, admin1, owner2, pm2, member2  (6)
-- created_by shareholder1
-- ===========================================================================
insert into public.conversation (id, org_id, kind, title, created_by, created_at) values
  ('00000000-0000-4000-a002-000000000009', '00000000-0000-4000-a000-000000000001', 'group', 'Dept Leads Sync', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', now() - interval '7 days')
on conflict (id) do nothing;

-- pm2 left NULL (unread) so the group shows unread for them
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at) values
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ebec9b74-622d-4194-9e7d-b18971376e75', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '10 minutes'),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', null),
  (gen_random_uuid(), '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '21642317-9162-4aec-be6d-1d2b9e6d9461', now() - interval '10 minutes')
on conflict (conversation_id, profile_id) do nothing;

insert into public.message (id, org_id, conversation_id, author_id, body, created_at) values
  ('00000000-0000-4000-a002-100000000170', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'Weekly cross-department sync thread. Drop blockers here so we can resolve them before they hit the portfolio review.', now() - interval '7 days'),
  ('00000000-0000-4000-a002-100000000171', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'From the admin side: RELO and ERP are both off_track. Both are gate problems, not execution problems.', now() - interval '7 days' + interval '1 hour'),
  ('00000000-0000-4000-a002-100000000172', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'Security is current. TOOLX review is wrapping up and the ISO vuln scan is done — no open blockers from us.', now() - interval '6 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000173', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ecdac319-fee9-43fd-bd04-82823d6f5d75', 'Confirming — TOOLX threat model is in review, expecting to clear the gate this week.', now() - interval '6 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000174', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'The recurring theme is single-owner departments stalling hand-offs. Legal and Facilities especially.', now() - interval '5 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000175', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Right. lena is the only Legal reviewer, so every project that touches Legal queues behind her.', now() - interval '5 days' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000176', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', '@[[846b262c-6325-4dfa-ac07-cec6a95bb7ca]] can you and the other admins look at staffing a second Legal reviewer this quarter?', now() - interval '4 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000177', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Will do. I''ll draft a proposal and run it by HR before the next review.', now() - interval '4 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000178', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '21642317-9162-4aec-be6d-1d2b9e6d9461', 'ISO audit packet is coming together — vuln report attached to the Quality workstream, just need the final sign-off.', now() - interval '3 days' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000179', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'Nice work member2. That keeps ISO from slipping to off_track.', now() - interval '3 days' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000180', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'Good. So the two real fires are RELO (Facilities gate) and ERP (Finance sign-off). Owners aware?', now() - interval '2 days' + interval '2 hours'),
  ('00000000-0000-4000-a002-100000000181', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', '846b262c-6325-4dfa-ac07-cec6a95bb7ca', 'Yes — amir is on the ERP Finance sign-off and tara is chasing the RELO Facilities gate. Both promised updates by Thursday.', now() - interval '2 days' + interval '4 hours'),
  ('00000000-0000-4000-a002-100000000182', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'b461dce5-3867-4c73-aa70-1b2bdbc60fda', 'Perfect. Let''s also socialize the bottleneck view in the next all-hands so people see where time is actually going.', now() - interval '1 day' + interval '3 hours'),
  ('00000000-0000-4000-a002-100000000183', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', 'Security can present the ISO and TOOLX wins as the positive examples if that helps.', now() - interval '1 day' + interval '5 hours'),
  ('00000000-0000-4000-a002-100000000184', '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a002-000000000009', 'ebec9b74-622d-4194-9e7d-b18971376e75', 'Love it. Thanks all — same time next week.', now() - interval '20 minutes')
on conflict (id) do nothing;