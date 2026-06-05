-- 34_seed_demo_data.sql
-- ADDITIVE demo data seed for the Northwind demo org. Generated to make every page/section
-- look alive (chat, DMs, files, comments, checklists, My Work tasks, meetings).
-- Idempotent: every row is in a fixed UUID block 00000000-0000-4000-a00N-... (N = domain) with
-- ON CONFLICT DO NOTHING, or conflicts on a natural unique key. Safe to re-run.
-- No existing rows are modified or deleted (the only UPDATE is file.current_version_id on files
-- this script itself inserts).
--
-- To remove everything this seed added (demo cleanup):
--   delete from public.message            where id::text like '00000000-0000-4000-a00_-%';
--   delete from public.meeting_participant where meeting_id in (select id from public.meeting where id::text like '00000000-0000-4000-a006-%');
--   delete from public.meeting            where id::text like '00000000-0000-4000-a006-%';
--   delete from public.file_version       where id::text like '00000000-0000-4000-a003-%';
--   delete from public.file               where id::text like '00000000-0000-4000-a003-%';
--   delete from public.comment            where id::text like '00000000-0000-4000-a004-%';
--   delete from public.checklist_item     where id::text like '00000000-0000-4000-a004-%';
--   delete from public.task               where id::text like '00000000-0000-4000-a005-%';
--   delete from public.conversation_member where conversation_id in (select id from public.conversation where id::text like '00000000-0000-4000-a002-%');
--   delete from public.conversation       where id::text like '00000000-0000-4000-a002-%';
--   -- (channel conversation_member backfill + trigger-generated notifications are left in place)
--
-- ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
--   N/A — this is a demo DATA seed (INSERT-only) against Postgres, not a schema/query migration.


-- ===================================================================================
-- DOMAIN 1: Channel membership + channel message threads
-- ===================================================================================
-- DOMAIN 1 — CHANNEL CHAT (id block 00000000-0000-4000-a001-...)

-- =====================================================================
-- STEP A — backfill channel membership (idempotent, data-driven)
-- =====================================================================

-- (1) Department channels: every department member joins their dept channel.
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at)
select gen_random_uuid(),
       c.org_id,
       c.id,
       dm.profile_id,
       now() - interval '5 minutes'
from public.conversation c
join public.department_member dm on dm.department_id = c.department_id
where c.kind = 'channel_department'
on conflict (conversation_id, profile_id) do nothing;

-- (2) Project channels: every member of any of a project's departments joins the project channel.
insert into public.conversation_member (id, org_id, conversation_id, profile_id, last_read_at)
select gen_random_uuid(),
       c.org_id,
       c.id,
       dm.profile_id,
       now() - interval '5 minutes'
from public.conversation c
join public.project_department pd
  on pd.project_id = c.project_id and pd.department_id is not null
join public.department_member dm on dm.department_id = pd.department_id
where c.kind = 'channel_project'
  and c.project_id <> '63e53fd8-2efc-411b-867e-5828b3ecb3c5'
on conflict (conversation_id, profile_id) do nothing;

-- =====================================================================
-- STEP B — message threads
-- =====================================================================

-- ---------- TOOLX project channel (75d8998e-...) : Finance/Procurement/IT/Security/Legal/HR ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000001','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b007','Kicking off the Tool X rollout thread here so Finance, Procurement, IT, Security and Legal stay in one place. Target go-live is end of quarter.',null, now() - interval '10 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000002','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b005','IT can start the SSO + SCIM provisioning work once Procurement confirms the seat count on the contract.',null, now() - interval '9 days 20 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000003','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b007','We are negotiating 150 seats for year one with an option to expand. Will lock the PO this week.','00000000-0000-4000-a001-000000000002', now() - interval '9 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000004','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','Security needs the vendor SOC 2 Type II and a data-flow diagram before we sign off the gate. Has anyone received those?',null, now() - interval '9 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000005','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b009','Legal has the DPA draft in review. Two redlines outstanding on sub-processor notification windows.',null, now() - interval '8 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000006','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','Vendor sent the SOC 2 — uploading to Files now. The data-flow diagram is still missing.','00000000-0000-4000-a001-000000000004', now() - interval '8 days 5 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000007','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b005','SSO config is staged in our IdP sandbox. Blocked on the seat count + a service account from the vendor.',null, now() - interval '7 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000008','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','ecdac319-fee9-43fd-bd04-82823d6f5d75','Security review checklist is roughly 60% done. Pen-test scoping call is booked for Thursday.',null, now() - interval '6 days 20 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000009','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b007','PO is signed. 150 seats confirmed. @[[72d5983f-a8fd-438e-b465-269dea720734]] is not on this channel but IT can proceed on provisioning now — seat count is final.',null, now() - interval '6 days 3 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000a','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b005','Great — kicking off provisioning. Will mark TOOLX-12 to doing.','00000000-0000-4000-a001-000000000009', now() - interval '5 days 22 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000b','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','21642317-9162-4aec-be6d-1d2b9e6d9461','Pen-test scoping done. Vendor agreed to a remediation SLA of 14 days for highs. Writing it into the security gate.',null, now() - interval '5 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000c','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b009','DPA fully executed. Sub-processor window settled at 30 days. Legal gate can be approved.',null, now() - interval '4 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000d','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b004','HR has the training plan drafted — two 45-min sessions plus a recorded walkthrough for new hires.',null, now() - interval '3 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000e','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','Still waiting on the data-flow diagram from the vendor. This is the last blocker on the security gate — flagging as at-risk.',null, now() - interval '2 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000000f','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b007','Escalated to the vendor account manager. Promised the diagram by tomorrow EOD.','00000000-0000-4000-a001-00000000000e', now() - interval '1 day 8 hours') on conflict (id) do nothing;

-- ---------- WEB project channel (b5e51477-...) : Marketing/Design/Engineering ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000010','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b001','Website relaunch channel is live. Marketing owns messaging + content, Design owns the system, Engineering builds. Let us keep handoffs tight.',null, now() - interval '9 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000011','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b004','Design system v2 tokens are merged. New type scale and the refreshed color ramp are in Figma — link in Files.',null, now() - interval '9 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000012','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','cc5a2290-8676-41c5-a54a-3d1adb5b587b','Eng can start the marketing-site rebuild once the hero + nav components are signed off. WEB-1 is scaffolded.',null, now() - interval '8 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000013','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','846b262c-6325-4dfa-ac07-cec6a95bb7ca','Hero + nav are ready for review. Mobile breakpoints included. Anyone have capacity to QA the responsive states?',null, now() - interval '8 days 1 hour') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000014','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','72d5983f-a8fd-438e-b465-269dea720734','I can pick up the responsive QA tomorrow morning. Will log issues against WEB-2.','00000000-0000-4000-a001-000000000013', now() - interval '7 days 16 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000015','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b001','Homepage copy v3 is final. Hero headline locked: "Ship work, not status updates." Handing to Design for layout.',null, now() - interval '7 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000016','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b010','Pulled in the new copy and tokens. Lighthouse perf dropped to 78 because of the hero video — investigating.',null, now() - interval '6 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000017','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b008','Suggest lazy-loading the hero video and serving a poster frame on first paint. That usually recovers 15+ points.','00000000-0000-4000-a001-000000000016', now() - interval '6 days 1 hour') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000018','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b010','Did the poster-frame trick — back up to 94. Thanks @[[87ec869e-bc5f-4521-b23e-22d54e56129a]] for the catch earlier on the layout shift too.',null, now() - interval '5 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000019','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b004','Design QA passed on hero, nav, footer, and the pricing table. Filing the remaining nits in WEB-141.',null, now() - interval '4 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001a','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b001','Launch checklist: redirects, analytics, OG tags, sitemap. Marketing will own the redirect map. Targeting Friday.',null, now() - interval '3 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001b','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','72d5983f-a8fd-438e-b465-269dea720734','Staging is green across all browsers. Redirect map wired into the edge config. Ready for a final review.',null, now() - interval '1 day 20 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001c','00000000-0000-4000-a000-000000000001','b5e51477-0486-4b91-8459-4f563ffae71b','00000000-0000-4000-a000-00000000b007','Reminder: WEB-146 (cookie banner copy) still needs Legal eyes before we flip prod.',null, now() - interval '5 hours') on conflict (id) do nothing;

-- ---------- ERP project channel (dcbd009f-...) : Finance/IT/Operations/Engineering ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001d','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b007','ERP migration kickoff. Finance is the data owner, IT runs the cutover, Operations validates workflows, Engineering builds the integration layer.',null, now() - interval '9 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001e','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b005','Legacy schema export is done — 3.2M rows across 41 tables. Mapping spreadsheet is in Files as erp-field-map-v1.xlsx.',null, now() - interval '8 days 20 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000001f','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b003','Integration layer skeleton is up. ERP-44 covers the AP/AR sync. We need Finance to confirm the chart-of-accounts mapping.',null, now() - interval '8 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000020','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b007','COA mapping confirmed for the top 3 entities. The intercompany accounts still need reconciliation before we map them.','00000000-0000-4000-a001-00000000001f', now() - interval '7 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000021','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b008','First dry-run migration: 2.9M of 3.2M rows loaded clean. The rest failed on currency-rounding and a few orphaned FKs.',null, now() - interval '6 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000022','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b010','Patched the rounding logic to use banker''s rounding and added FK-orphan quarantine. Re-running tonight.','00000000-0000-4000-a001-000000000021', now() - interval '6 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000023','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b005','Second dry-run: 100% loaded, reconciliation totals match the legacy GL to the cent. ERP-58 can move to review.',null, now() - interval '4 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000024','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b005','Ops validated the order-to-cash workflow on staging. Two reports render differently — chasing the layout config.',null, now() - interval '3 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000025','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b003','Cutover plan drafted: freeze Friday 6pm, migrate overnight, validate Saturday, go-live Monday. Need sign-off from all four streams.',null, now() - interval '2 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000026','00000000-0000-4000-a000-000000000001','dcbd009f-b64f-4d57-920b-2213b67f1f09','00000000-0000-4000-a000-00000000b007','Finance signs off on the cutover window. ERP-61 reconciliation pack is attached for the audit trail.','00000000-0000-4000-a001-000000000025', now() - interval '1 day 4 hours') on conflict (id) do nothing;

-- ---------- RELO project channel (d8ebdc9c-...) : Operations/Facilities/Legal ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000027','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b005','Office relocation channel. We are off-track on the lease timeline — let us use this to unblock fast.',null, now() - interval '8 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000028','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b009','Legal flagged two clauses in the new lease: the early-termination penalty and the restoration obligation. Negotiating both.',null, now() - interval '7 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000029','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b007','Facilities walkthrough done. Floor 3 needs new HVAC zoning and 40 additional network drops. Quote attached as relo-fitout-quote.pdf.',null, now() - interval '6 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002a','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b005','Moving company shortlist is down to two. Both can hit the target weekend. RELO-1 holds the logistics plan.','00000000-0000-4000-a001-000000000027', now() - interval '4 days 22 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002b','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b009','Early-termination penalty reduced by 40% after negotiation. Restoration clause still open — landlord wants full repaint.',null, now() - interval '3 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002c','00000000-0000-4000-a000-000000000001','d8ebdc9c-218e-482b-924f-a57049fc45e1','00000000-0000-4000-a000-00000000b007','Fit-out vendor can start the week after signature. Critical path is the lease, then network drops, then the move.',null, now() - interval '1 day 12 hours') on conflict (id) do nothing;

-- ---------- ISO project channel (98feff3f-...) : Quality/Operations/Legal ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002d','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b004','ISO 27001 certification channel. Quality drives the audit prep, Operations owns process evidence, Legal reviews the policy set.',null, now() - interval '8 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002e','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b004','Gap analysis is complete. 18 of 93 controls need work. The big ones: access reviews, incident logging, and supplier risk.',null, now() - interval '7 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000002f','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b009','Legal has drafted the information-security policy and the acceptable-use policy. Both in Files for review under ISO-2.',null, now() - interval '5 days 16 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000030','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b005','Operations has collected change-management evidence for the last two quarters. Access-review records are still being compiled.','00000000-0000-4000-a001-00000000002e', now() - interval '4 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000031','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b004','Stage 1 audit booked for the 28th. We need all 18 gap items at least in-progress with evidence before then.',null, now() - interval '2 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000032','00000000-0000-4000-a000-000000000001','98feff3f-6647-4e3e-8315-79e2d8ac9c29','00000000-0000-4000-a000-00000000b004','Risk treatment plan signed off. ISO-3 tracks the remaining remediation. We are at-risk on the access-review item only.',null, now() - interval '6 hours') on conflict (id) do nothing;

-- ---------- ONB project channel (4588a26f-...) : HR/Training + IT ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000033','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b004','New-hire onboarding revamp. HR owns the journey and content, IT owns account + hardware provisioning. Goal: day-one ready for every hire.',null, now() - interval '7 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000034','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b005','IT built the provisioning automation: AD account, email, SSO, and a laptop ticket all fire from one HR trigger. ONB-2 covers it.',null, now() - interval '6 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000035','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b004','Love it. Can we add a 7-day and 30-day check-in to the journey automatically? That closes the loop for managers.','00000000-0000-4000-a001-000000000034', now() - interval '5 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000036','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b003','Added both check-ins as scheduled tasks. They route to the hiring manager and HR. Tested end to end.',null, now() - interval '3 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000037','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b004','Welcome packet and the first-week schedule template are finalized in Files. ONB-1 ready for review.',null, now() - interval '2 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000038','00000000-0000-4000-a000-000000000001','4588a26f-b3aa-4347-9c3f-0dfabec83ab6','00000000-0000-4000-a000-00000000b007','Hardware stock check: we have 6 laptops imaged and ready. Reorder lead time is 2 weeks, so flagging for the next cohort.',null, now() - interval '20 hours') on conflict (id) do nothing;

-- ---------- Engineering dept channel (7307e29e-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000039','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b003','Morning all. Sprint goal this cycle: ERP integration layer to green + the WEB relaunch handoff. Standup at 9:30.',null, now() - interval '9 days 22 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003a','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','72d5983f-a8fd-438e-b465-269dea720734','I split the ERP sync into AP/AR (ERP-44) and the reconciliation job (ERP-58). Picking up AP/AR myself.',null, now() - interval '9 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003b','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','87ec869e-bc5f-4521-b23e-22d54e56129a','CI has been flaky on the integration tests — the Postgres container races the migration step. Looking into a healthcheck.',null, now() - interval '8 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003c','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b010','Added a pg_isready healthcheck + a wait loop. Three green runs in a row now. PR is up for review.','00000000-0000-4000-a001-00000000003b', now() - interval '8 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003d','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','cc5a2290-8676-41c5-a54a-3d1adb5b587b','Reviewed and approved. Nice fix. Merging.','00000000-0000-4000-a001-00000000003c', now() - interval '7 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003e','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','cc5a2290-8676-41c5-a54a-3d1adb5b587b','Heads up: we are bumping the Node runtime to 20 LTS next week. Please rebuild your local containers after the merge.',null, now() - interval '6 days 16 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000003f','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b008','WEB responsive QA found a layout shift on the pricing table at 768px. Logged it and assigned to erik.',null, now() - interval '6 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000040','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b010','Fixed — was a missing min-width on the grid track. Pushed. @[[cc5a2290-8676-41c5-a54a-3d1adb5b587b]] can you sanity-check on a real device?',null, now() - interval '5 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000041','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','cc5a2290-8676-41c5-a54a-3d1adb5b587b','Checked on an iPhone and a Pixel — clean. Good to ship.','00000000-0000-4000-a001-000000000040', now() - interval '5 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000042','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','72d5983f-a8fd-438e-b465-269dea720734','Reconciliation job is matching the legacy GL to the cent on the second dry-run. Moving ERP-58 to review.',null, now() - interval '4 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000043','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b003','Reminder to fill in your weekly status before EOD so the portfolio dashboard is accurate for the shareholder review.',null, now() - interval '3 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000044','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','00000000-0000-4000-a000-00000000b008','Postmortem for last week''s staging outage is written up. Root cause: connection-pool exhaustion under the migration load.',null, now() - interval '1 day 16 hours') on conflict (id) do nothing;

-- ---------- Security dept channel (a7251032-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000045','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','00000000-0000-4000-a000-00000000b006','Weekly security sync notes here. Priorities: Tool X vendor review, the ISO access-review evidence, and patching the VPN appliance.',null, now() - interval '9 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000046','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','Tool X vendor SOC 2 is in. No major exceptions, but they self-host one sub-processor we have not assessed. Adding to the gate.',null, now() - interval '8 days 16 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000047','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','21642317-9162-4aec-be6d-1d2b9e6d9461','VPN appliance CVE is rated critical. I have the patch staged for the Saturday maintenance window. Will need a 20-min outage.',null, now() - interval '8 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000048','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','00000000-0000-4000-a000-00000000b006','Approved the window. Send the heads-up to IT and Operations so nobody schedules a deploy over it.','00000000-0000-4000-a001-000000000047', now() - interval '7 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000049','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','ecdac319-fee9-43fd-bd04-82823d6f5d75','Quarterly access review kicked off. 12 stale accounts found — 4 already deprovisioned, 8 pending manager confirmation.',null, now() - interval '6 days 18 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004a','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','00000000-0000-4000-a000-00000000b007','I can pull the IT-side access logs to back the ISO evidence. Will export them to Files by Friday.',null, now() - interval '6 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004b','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','21642317-9162-4aec-be6d-1d2b9e6d9461','VPN patch applied during the window. Zero issues, appliance back in 14 minutes. Closing the CVE ticket.',null, now() - interval '5 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004c','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','00000000-0000-4000-a000-00000000b006','Phishing simulation results are in: 8% click rate, down from 14% last quarter. Repeat clickers get a short refresher module.',null, now() - interval '4 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004d','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','ecdac319-fee9-43fd-bd04-82823d6f5d75','All 8 stale accounts now confirmed and disabled. Access-review evidence pack is complete for the ISO audit.','00000000-0000-4000-a001-000000000049', now() - interval '3 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004e','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','Tool X sub-processor assessed — acceptable with a contractual data-residency commitment. Legal is adding the clause. Security gate nearly clear.',null, now() - interval '1 day 22 hours') on conflict (id) do nothing;

-- ---------- IT dept channel (96f39788-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000004f','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b005','IT ops thread. Open items: Tool X provisioning, ERP cutover infra, the onboarding automation, and the VPN maintenance window.',null, now() - interval '9 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000050','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b003','Tool X SSO is staged. As soon as the seat count is final from Procurement I can flip provisioning on.',null, now() - interval '8 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000051','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b007','I provisioned the ERP staging environment — 3 app nodes + a read replica. Costs are within the migration budget.',null, now() - interval '7 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000052','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b005','Good. Make sure the read replica has the same Postgres minor version as prod so the dry-run is representative.','00000000-0000-4000-a001-000000000051', now() - interval '6 days 20 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000053','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b003','Onboarding provisioning automation is live in staging. One HR trigger fans out to AD, email, SSO, and a hardware ticket.',null, now() - interval '5 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000054','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b007','Pulling the access logs Security asked for to support the ISO audit. Export will land in Files by Friday.',null, now() - interval '4 days 16 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000055','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b005','VPN maintenance window confirmed with Security for Saturday. I have notified all teams to hold deploys.',null, now() - interval '3 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000056','00000000-0000-4000-a000-000000000001','96f39788-935f-48b8-8454-c962cbdaa248','00000000-0000-4000-a000-00000000b003','Tool X provisioning is running now that the PO is signed. First 30 accounts created and synced cleanly.',null, now() - interval '1 day 10 hours') on conflict (id) do nothing;

-- ---------- Design dept channel (998577c5-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000057','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','00000000-0000-4000-a000-00000000b004','Design weekly. Focus: ship the v2 design system and finish the website relaunch components.',null, now() - interval '8 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000058','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','846b262c-6325-4dfa-ac07-cec6a95bb7ca','v2 tokens are merged — type scale, color ramp, spacing, and elevation. Documented in the system file.',null, now() - interval '7 days 6 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000059','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','00000000-0000-4000-a000-00000000b001','Can the new color ramp meet AA contrast on the muted text token? We had complaints on the old one.',null, now() - interval '6 days 12 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005a','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','00000000-0000-4000-a000-00000000b004','Darkened the muted token one step — now 4.7:1 on the surface background. Updated the contrast audit in Files.','00000000-0000-4000-a001-000000000059', now() - interval '5 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005b','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','846b262c-6325-4dfa-ac07-cec6a95bb7ca','Hero, nav, footer, and pricing table are all in the relaunch kit and handed to Engineering. Mobile states included.',null, now() - interval '3 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005c','00000000-0000-4000-a000-000000000001','998577c5-071c-40b0-ab2b-69d83708b699','00000000-0000-4000-a000-00000000b004','Design QA on staging passed. Just a few spacing nits on the pricing table — filed for Eng. Nice work everyone.',null, now() - interval '1 day 6 hours') on conflict (id) do nothing;

-- ---------- Marketing dept channel (a342e2e1-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005d','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b001','Marketing sync. Big item is the website relaunch content + the launch campaign. Let us lock the messaging this week.',null, now() - interval '8 days 2 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005e','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b001','Homepage copy is at v3. Hero headline locked. Still need a one-liner for the integrations section.',null, now() - interval '7 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-00000000005f','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b004','For integrations, what about "Plug Silk into the tools your teams already live in." Keeps it concrete.','00000000-0000-4000-a001-00000000005e', now() - interval '6 days 14 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000060','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b001','That works — using it. Launch email sequence drafted: teaser, launch day, and a follow-up case study. In Files.',null, now() - interval '5 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000061','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b001','Redirect map is my action item for the launch checklist. Working through the top 50 URLs by traffic first.',null, now() - interval '3 days 4 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000062','00000000-0000-4000-a000-000000000001','a342e2e1-d825-4d16-ab73-b95192b9b3ad','00000000-0000-4000-a000-00000000b004','Social assets for launch day are ready — square, story, and banner sizes exported. Tagging them in the relaunch folder.',null, now() - interval '18 hours') on conflict (id) do nothing;

-- ---------- Legal dept channel (007ffd43-...) ----------
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000063','00000000-0000-4000-a000-000000000001','007ffd43-0257-4ea7-aa44-c65a47388a5e','00000000-0000-4000-a000-00000000b009','Legal queue this week: Tool X DPA, the relocation lease redlines, ISO policy set, and the website cookie-banner copy.',null, now() - interval '8 days 10 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000064','00000000-0000-4000-a000-000000000001','007ffd43-0257-4ea7-aa44-c65a47388a5e','00000000-0000-4000-a000-00000000b009','Tool X DPA: two redlines remaining on sub-processor notification. Sent back to the vendor with our 30-day position.',null, now() - interval '7 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000065','00000000-0000-4000-a000-000000000001','007ffd43-0257-4ea7-aa44-c65a47388a5e','00000000-0000-4000-a000-00000000b009','Lease: early-termination penalty negotiated down 40%. Restoration clause is the last sticking point with the landlord.',null, now() - interval '5 days 8 hours') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000066','00000000-0000-4000-a000-000000000001','007ffd43-0257-4ea7-aa44-c65a47388a5e','00000000-0000-4000-a000-00000000b009','ISO infosec + acceptable-use policies drafted and shared with Quality for review. Aligned to the Annex A controls.',null, now() - interval '4 days') on conflict (id) do nothing;
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-000000000067','00000000-0000-4000-a000-000000000001','007ffd43-0257-4ea7-aa44-c65a47388a5e','00000000-0000-4000-a000-00000000b009','Tool X DPA fully executed today. Adding the data-residency clause Security requested for the sub-processor.',null, now() - interval '1 day 18 hours') on conflict (id) do nothing;

-- =====================================================================
-- STEP C — unread accents: ONE extra final message in exactly three channels
-- =====================================================================

-- Engineering dept channel (final, after the 5-min read cursor -> unread)
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-0000000000a1','00000000-0000-4000-a000-000000000001','7307e29e-0edc-43bc-9a8d-e99ba2b4f756','72d5983f-a8fd-438e-b465-269dea720734','Quick one before standup: who can take the on-call pager this week? Shout if you have a conflict.',null, now() - interval '1 minute') on conflict (id) do nothing;

-- TOOLX project channel (final, unread)
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-0000000000a2','00000000-0000-4000-a000-000000000001','75d8998e-6ec4-4643-971e-ec28b9991bd8','00000000-0000-4000-a000-00000000b007','Vendor just sent the data-flow diagram — uploaded to Files. Security can do the final gate review now.',null, now() - interval '1 minute') on conflict (id) do nothing;

-- Security dept channel (final, unread)
insert into public.message (id, org_id, conversation_id, author_id, body, reply_to_id, created_at) values
('00000000-0000-4000-a001-0000000000a3','00000000-0000-4000-a000-000000000001','a7251032-0038-45b7-82b5-ef04b5f6a2ca','00000000-0000-4000-a000-00000000b006','Tool X data-flow diagram is in. Last item on the security gate — let us clear it today and unblock the rollout.',null, now() - interval '1 minute') on conflict (id) do nothing;


-- ===================================================================================
-- DOMAIN 2: Direct messages + group conversations
-- ===================================================================================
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


-- ===================================================================================
-- DOMAIN 3: Files + version history
-- ===================================================================================
-- ============================================================================
-- DOMAIN 3 — FILES (listings only, no real bytes). id block: 00000000-0000-4000-a003-...
--   file ids:         00000000-0000-4000-a003-f0000000NNNN
--   file_version ids: 00000000-0000-4000-a003-e0000000NNNN   (hex-safe; 'v' is not valid hex)
-- Order per file: file -> its versions -> update file.current_version_id (own files only).
-- Idempotent: on conflict (id) do nothing; updates target only the literal file id just inserted.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- A — PROJECT FILES (parent_type='project')
-- ----------------------------------------------------------------------------

-- TOOLX (c001) ----------------------------------------------------------------

-- f0001 Tool X – Architecture.pdf (3 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000001','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c001','00000000-0000-4000-a000-00000000c001','Tool X – Architecture.pdf',null,'72d5983f-a8fd-438e-b465-269dea720734', now() - interval '41 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000001','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000001',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000001/v1/Tool X – Architecture.pdf',1842310,'application/pdf','72d5983f-a8fd-438e-b465-269dea720734', now() - interval '41 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000002','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000001',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000001/v2/Tool X – Architecture.pdf',1990877,'application/pdf','00000000-0000-4000-a000-00000000b003', now() - interval '33 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000003','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000001',3,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000001/v3/Tool X – Architecture.pdf',2103442,'application/pdf','72d5983f-a8fd-438e-b465-269dea720734', now() - interval '18 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000003' where id='00000000-0000-4000-a003-f00000000001';

-- f0002 Security Threat Model.pdf (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000002','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c001','00000000-0000-4000-a000-00000000c001','Security Threat Model.pdf',null,'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '37 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000004','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000002',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000002/v1/Security Threat Model.pdf',987221,'application/pdf','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '37 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000005','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000002',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000002/v2/Security Threat Model.pdf',1054990,'application/pdf','ecdac319-fee9-43fd-bd04-82823d6f5d75', now() - interval '12 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000005' where id='00000000-0000-4000-a003-f00000000002';

-- f0003 Tool X – Vendor Contract.docx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000003','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c001','00000000-0000-4000-a000-00000000c001','Tool X – Vendor Contract.docx',null,'00000000-0000-4000-a000-00000000b009', now() - interval '29 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000006','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000003',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000003/v1/Tool X – Vendor Contract.docx',146880,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b009', now() - interval '29 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000006' where id='00000000-0000-4000-a003-f00000000003';

-- f0004 Tool X – Rollout Budget.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000004','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c001','00000000-0000-4000-a000-00000000c001','Tool X – Rollout Budget.xlsx',null,'00000000-0000-4000-a000-00000000b007', now() - interval '26 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000007','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000004',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000004/v1/Tool X – Rollout Budget.xlsx',58234,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '26 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000008','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000004',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000004/v2/Tool X – Rollout Budget.xlsx',61902,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '9 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000008' where id='00000000-0000-4000-a003-f00000000004';

-- f0005 Procurement – RFP Scoring.xlsx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000005','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c001','00000000-0000-4000-a000-00000000c001','Procurement – RFP Scoring.xlsx',null,'00000000-0000-4000-a000-00000000b007', now() - interval '22 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000009','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000005',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000005/v1/Procurement – RFP Scoring.xlsx',43117,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '22 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000009' where id='00000000-0000-4000-a003-f00000000005';

-- WEB (c005) ------------------------------------------------------------------

-- f0006 Brand Guidelines v3.pdf (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000006','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c005','00000000-0000-4000-a000-00000000c005','Brand Guidelines v3.pdf',null,'00000000-0000-4000-a000-00000000b004', now() - interval '40 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000010','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000006',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000006/v1/Brand Guidelines v3.pdf',5523001,'application/pdf','00000000-0000-4000-a000-00000000b004', now() - interval '40 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000011','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000006',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000006/v2/Brand Guidelines v3.pdf',5781990,'application/pdf','00000000-0000-4000-a000-00000000b001', now() - interval '15 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000011' where id='00000000-0000-4000-a003-f00000000006';

-- f0007 Homepage Mockups.fig (3 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000007','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c005','00000000-0000-4000-a000-00000000c005','Homepage Mockups.fig',null,'00000000-0000-4000-a000-00000000b004', now() - interval '34 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000012','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000007',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000007/v1/Homepage Mockups.fig',12880221,'application/octet-stream','00000000-0000-4000-a000-00000000b004', now() - interval '34 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000013','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000007',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000007/v2/Homepage Mockups.fig',13442880,'application/octet-stream','846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '21 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000014','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000007',3,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000007/v3/Homepage Mockups.fig',14002133,'application/octet-stream','00000000-0000-4000-a000-00000000b004', now() - interval '6 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000014' where id='00000000-0000-4000-a003-f00000000007';

-- f0008 Homepage Hero.png (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000008','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c005','00000000-0000-4000-a000-00000000c005','Homepage Hero.png',null,'846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '11 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000015','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000008',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000008/v1/Homepage Hero.png',2210448,'image/png','846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '11 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000015' where id='00000000-0000-4000-a003-f00000000008';

-- f0009 Content Migration Sheet.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000009','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c005','00000000-0000-4000-a000-00000000c005','Content Migration Sheet.xlsx',null,'00000000-0000-4000-a000-00000000b001', now() - interval '24 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000016','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000009',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000009/v1/Content Migration Sheet.xlsx',98442,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b001', now() - interval '24 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000017','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000009',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000009/v2/Content Migration Sheet.xlsx',107330,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b003', now() - interval '7 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000017' where id='00000000-0000-4000-a003-f00000000009';

-- f0010 WEB – Component Library.fig (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000010','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c005','00000000-0000-4000-a000-00000000c005','WEB – Component Library.fig',null,'846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '17 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000018','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000010',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000010/v1/WEB – Component Library.fig',8993120,'application/octet-stream','846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '17 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000018' where id='00000000-0000-4000-a003-f00000000010';

-- RELO (c002) -----------------------------------------------------------------

-- f0011 Lease Heads of Terms.docx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000011','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c002','00000000-0000-4000-a000-00000000c002','Lease Heads of Terms.docx',null,'00000000-0000-4000-a000-00000000b009', now() - interval '45 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000019','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000011',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000011/v1/Lease Heads of Terms.docx',132044,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b009', now() - interval '45 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000020','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000011',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000011/v2/Lease Heads of Terms.docx',141207,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b005', now() - interval '20 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000020' where id='00000000-0000-4000-a003-f00000000011';

-- f0012 Floor Plan – Level 3.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000012','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c002','00000000-0000-4000-a000-00000000c002','Floor Plan – Level 3.pdf',null,'00000000-0000-4000-a000-00000000b007', now() - interval '31 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000021','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000012',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000012/v1/Floor Plan – Level 3.pdf',3309882,'application/pdf','00000000-0000-4000-a000-00000000b007', now() - interval '31 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000021' where id='00000000-0000-4000-a003-f00000000012';

-- f0013 Relocation Plan.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000013','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c002','00000000-0000-4000-a000-00000000c002','Relocation Plan.xlsx',null,'00000000-0000-4000-a000-00000000b005', now() - interval '28 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000022','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000013',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000013/v1/Relocation Plan.xlsx',72118,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b005', now() - interval '28 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000023','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000013',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000013/v2/Relocation Plan.xlsx',79904,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b005', now() - interval '5 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000023' where id='00000000-0000-4000-a003-f00000000013';

-- f0014 Movers – Quote Comparison.xlsx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000014','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c002','00000000-0000-4000-a000-00000000c002','Movers – Quote Comparison.xlsx',null,'00000000-0000-4000-a000-00000000b007', now() - interval '14 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000024','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000014',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000014/v1/Movers – Quote Comparison.xlsx',51220,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '14 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000024' where id='00000000-0000-4000-a003-f00000000014';

-- ERP (c006) ------------------------------------------------------------------

-- f0015 Data Migration Plan.xlsx (3 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000015','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c006','00000000-0000-4000-a000-00000000c006','Data Migration Plan.xlsx',null,'00000000-0000-4000-a000-00000000b005', now() - interval '43 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000025','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000015',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000015/v1/Data Migration Plan.xlsx',88110,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b005', now() - interval '43 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000026','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000015',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000015/v2/Data Migration Plan.xlsx',96402,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b003', now() - interval '25 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000027','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000015',3,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000015/v3/Data Migration Plan.xlsx',101998,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b005', now() - interval '8 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000027' where id='00000000-0000-4000-a003-f00000000015';

-- f0016 ERP – Cutover Runbook.pdf (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000016','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c006','00000000-0000-4000-a000-00000000c006','ERP – Cutover Runbook.pdf',null,'00000000-0000-4000-a000-00000000b003', now() - interval '30 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000028','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000016',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000016/v1/ERP – Cutover Runbook.pdf',654221,'application/pdf','00000000-0000-4000-a000-00000000b003', now() - interval '30 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000029','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000016',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000016/v2/ERP – Cutover Runbook.pdf',712880,'application/pdf','cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '10 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000029' where id='00000000-0000-4000-a003-f00000000016';

-- f0017 ERP – Finance GL Mapping.xlsx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000017','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c006','00000000-0000-4000-a000-00000000c006','ERP – Finance GL Mapping.xlsx',null,'00000000-0000-4000-a000-00000000b007', now() - interval '23 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000030','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000017',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000017/v1/ERP – Finance GL Mapping.xlsx',64551,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '23 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000030' where id='00000000-0000-4000-a003-f00000000017';

-- f0018 ERP – Integration Architecture.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000018','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c006','00000000-0000-4000-a000-00000000c006','ERP – Integration Architecture.pdf',null,'cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '16 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000031','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000018',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000018/v1/ERP – Integration Architecture.pdf',1455320,'application/pdf','cc5a2290-8676-41c5-a54a-3d1adb5b587b', now() - interval '16 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000031' where id='00000000-0000-4000-a003-f00000000018';

-- ISO (c004) ------------------------------------------------------------------

-- f0019 ISO 27001 – Statement of Applicability.docx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000019','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c004','00000000-0000-4000-a000-00000000c004','ISO 27001 – Statement of Applicability.docx',null,'00000000-0000-4000-a000-00000000b004', now() - interval '38 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000032','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000019',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000019/v1/ISO 27001 – Statement of Applicability.docx',221008,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b004', now() - interval '38 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000033','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000019',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000019/v2/ISO 27001 – Statement of Applicability.docx',238771,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '13 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000033' where id='00000000-0000-4000-a003-f00000000019';

-- f0020 ISO – Internal Audit Report.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000020','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c004','00000000-0000-4000-a000-00000000c004','ISO – Internal Audit Report.pdf',null,'00000000-0000-4000-a000-00000000b005', now() - interval '19 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000034','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000020',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000020/v1/ISO – Internal Audit Report.pdf',889432,'application/pdf','00000000-0000-4000-a000-00000000b005', now() - interval '19 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000034' where id='00000000-0000-4000-a003-f00000000020';

-- f0021 ISO – Risk Register.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000021','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c004','00000000-0000-4000-a000-00000000c004','ISO – Risk Register.xlsx',null,'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '27 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000035','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000021',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000021/v1/ISO – Risk Register.xlsx',55890,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '27 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000036','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000021',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000021/v2/ISO – Risk Register.xlsx',60331,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','ecdac319-fee9-43fd-bd04-82823d6f5d75', now() - interval '4 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000036' where id='00000000-0000-4000-a003-f00000000021';

-- ONB (c003) ------------------------------------------------------------------

-- f0022 Onboarding Checklist.docx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000022','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c003','00000000-0000-4000-a000-00000000c003','Onboarding Checklist.docx',null,'00000000-0000-4000-a000-00000000b004', now() - interval '35 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000037','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000022',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000022/v1/Onboarding Checklist.docx',74220,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b004', now() - interval '35 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000038','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000022',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000022/v2/Onboarding Checklist.docx',81004,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b004', now() - interval '12 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000038' where id='00000000-0000-4000-a003-f00000000022';

-- f0023 New Hire IT Setup Guide.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000023','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c003','00000000-0000-4000-a000-00000000c003','New Hire IT Setup Guide.pdf',null,'00000000-0000-4000-a000-00000000b005', now() - interval '21 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000039','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000023',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000023/v1/New Hire IT Setup Guide.pdf',432119,'application/pdf','00000000-0000-4000-a000-00000000b005', now() - interval '21 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000039' where id='00000000-0000-4000-a003-f00000000023';

-- f0024 Org Chart & Buddy Assignments.xlsx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000024','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c003','00000000-0000-4000-a000-00000000c003','Org Chart & Buddy Assignments.xlsx',null,'00000000-0000-4000-a000-00000000b004', now() - interval '9 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000040','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000024',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000024/v1/Org Chart & Buddy Assignments.xlsx',39880,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b004', now() - interval '9 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000040' where id='00000000-0000-4000-a003-f00000000024';

-- f0025 Welcome Pack.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000025','00000000-0000-4000-a000-000000000001','project','00000000-0000-4000-a000-00000000c003','00000000-0000-4000-a000-00000000c003','Welcome Pack.pdf',null,'00000000-0000-4000-a000-00000000b001', now() - interval '6 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000041','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000025',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000025/v1/Welcome Pack.pdf',1208440,'application/pdf','00000000-0000-4000-a000-00000000b001', now() - interval '6 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000041' where id='00000000-0000-4000-a003-f00000000025';

-- ----------------------------------------------------------------------------
-- B — TASK ATTACHMENTS (parent_type='task')
-- ----------------------------------------------------------------------------

-- TOOLX-12 (project c001) — 2 attachments
-- f0026 Tool X – Integration Spec.pdf (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000026','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='TOOLX-12'),'00000000-0000-4000-a000-00000000c001','Tool X – Integration Spec.pdf',null,'72d5983f-a8fd-438e-b465-269dea720734', now() - interval '15 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000042','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000026',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000026/v1/Tool X – Integration Spec.pdf',512004,'application/pdf','72d5983f-a8fd-438e-b465-269dea720734', now() - interval '15 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000043','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000026',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000026/v2/Tool X – Integration Spec.pdf',548890,'application/pdf','00000000-0000-4000-a000-00000000b003', now() - interval '3 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000043' where id='00000000-0000-4000-a003-f00000000026';

-- f0027 API Auth Flow.png (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000027','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='TOOLX-12'),'00000000-0000-4000-a000-00000000c001','API Auth Flow.png',null,'00000000-0000-4000-a000-00000000b003', now() - interval '4 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000044','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000027',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000027/v1/API Auth Flow.png',344118,'image/png','00000000-0000-4000-a000-00000000b003', now() - interval '4 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000044' where id='00000000-0000-4000-a003-f00000000027';

-- TOOLX-17 (project c001) — 1 attachment
-- f0028 Vendor Security Questionnaire.docx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000028','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='TOOLX-17'),'00000000-0000-4000-a000-00000000c001','Vendor Security Questionnaire.docx',null,'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '11 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000045','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000028',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000028/v1/Vendor Security Questionnaire.docx',98321,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '11 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000045' where id='00000000-0000-4000-a003-f00000000028';

-- WEB-141 (project c005) — 2 attachments
-- f0029 Pricing Page Redesign.fig (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000029','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='WEB-141'),'00000000-0000-4000-a000-00000000c005','Pricing Page Redesign.fig',null,'846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '13 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000046','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000029',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000029/v1/Pricing Page Redesign.fig',6620114,'application/octet-stream','846b262c-6325-4dfa-ac07-cec6a95bb7ca', now() - interval '13 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000047','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000029',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000029/v2/Pricing Page Redesign.fig',6991880,'application/octet-stream','00000000-0000-4000-a000-00000000b004', now() - interval '2 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000047' where id='00000000-0000-4000-a003-f00000000029';

-- f0030 Pricing Page Copy.docx (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000030','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='WEB-141'),'00000000-0000-4000-a000-00000000c005','Pricing Page Copy.docx',null,'00000000-0000-4000-a000-00000000b001', now() - interval '5 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000048','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000030',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000030/v1/Pricing Page Copy.docx',28441,'application/vnd.openxmlformats-officedocument.wordprocessingml.document','00000000-0000-4000-a000-00000000b001', now() - interval '5 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000048' where id='00000000-0000-4000-a003-f00000000030';

-- ERP-58 (project c006) — 1 attachment
-- f0031 GL Reconciliation Results.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000031','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='ERP-58'),'00000000-0000-4000-a000-00000000c006','GL Reconciliation Results.xlsx',null,'00000000-0000-4000-a000-00000000b007', now() - interval '9 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000049','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000031',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000031/v1/GL Reconciliation Results.xlsx',71220,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b007', now() - interval '9 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000050','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000031',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000031/v2/GL Reconciliation Results.xlsx',75990,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','00000000-0000-4000-a000-00000000b005', now() - interval '2 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000050' where id='00000000-0000-4000-a003-f00000000031';

-- RELO-3 (project c002) — 1 attachment
-- f0032 Site Survey Photos.png (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000032','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='RELO-3'),'00000000-0000-4000-a000-00000000c002','Site Survey Photos.png',null,'00000000-0000-4000-a000-00000000b005', now() - interval '8 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000051','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000032',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000032/v1/Site Survey Photos.png',4120880,'image/png','00000000-0000-4000-a000-00000000b005', now() - interval '8 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000051' where id='00000000-0000-4000-a003-f00000000032';

-- ISO-2 (project c004) — 2 attachments
-- f0033 Control Evidence Bundle.pdf (1 version)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000033','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='ISO-2'),'00000000-0000-4000-a000-00000000c004','Control Evidence Bundle.pdf',null,'00000000-0000-4000-a000-00000000b004', now() - interval '10 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000052','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000033',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000033/v1/Control Evidence Bundle.pdf',2884119,'application/pdf','00000000-0000-4000-a000-00000000b004', now() - interval '10 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000052' where id='00000000-0000-4000-a003-f00000000033';

-- f0034 Access Review Log.xlsx (2 versions)
insert into public.file (id, org_id, parent_type, parent_id, project_id, name, current_version_id, created_by, created_at)
values ('00000000-0000-4000-a003-f00000000034','00000000-0000-4000-a000-000000000001','task',(select id from public.task where key='ISO-2'),'00000000-0000-4000-a000-00000000c004','Access Review Log.xlsx',null,'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '7 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000053','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000034',1,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000034/v1/Access Review Log.xlsx',46220,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','f1dca9bb-53d6-4f12-9b45-c02e3eee01c5', now() - interval '7 days')
on conflict (id) do nothing;
insert into public.file_version (id, org_id, file_id, version_no, storage_path, size_bytes, mime_type, uploaded_by, created_at)
values ('00000000-0000-4000-a003-e00000000054','00000000-0000-4000-a000-000000000001','00000000-0000-4000-a003-f00000000034',2,'org/00000000-0000-4000-a000-000000000001/00000000-0000-4000-a003-f00000000034/v2/Access Review Log.xlsx',49881,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','ecdac319-fee9-43fd-bd04-82823d6f5d75', now() - interval '1 days')
on conflict (id) do nothing;
update public.file set current_version_id='00000000-0000-4000-a003-e00000000054' where id='00000000-0000-4000-a003-f00000000034';


-- ===================================================================================
-- DOMAIN 4: Comments + checklists on existing tasks
-- ===================================================================================
-- DOMAIN 4 — COMMENTS + CHECKLIST ITEMS (idempotent seed)
-- org_id constant: 00000000-0000-4000-a000-000000000001
-- id block: 00000000-0000-4000-a004-XXXXXXXXXXXX

-- ============================================================
-- COMMENTS (id counter: c0000NNN)
-- ============================================================

-- TOOLX-12 (IT) Provision production environment
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00001','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'00000000-0000-4000-a000-00000000b005','Spun up the prod VPC and the two app subnets. Still waiting on the firewall change request to open 443 to the LB.', now() - interval '8 days'),
('00000000-0000-4000-a004-000000c00002','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'00000000-0000-4000-a000-00000000b007','Firewall CR is approved as of this morning. Rule pushed — can you confirm the health check is green from outside the subnet?', now() - interval '7 days 3 hours'),
('00000000-0000-4000-a004-000000c00003','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'00000000-0000-4000-a000-00000000b003','Health check is green. @[[72d5983f-a8fd-438e-b465-269dea720734]] can you point the staging DNS record at the new LB so we can smoke test before cutover?', now() - interval '6 days 1 hours'),
('00000000-0000-4000-a004-000000c00004','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'72d5983f-a8fd-438e-b465-269dea720734','DNS updated, TTL was already low so it propagated fast. Smoke test passing on staging. Holding prod cutover until Security signs off on TOOLX-17.', now() - interval '4 days 6 hours')
on conflict (id) do nothing;

-- TOOLX-14 (IT) Configure SSO & SCIM provisioning
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00005','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'00000000-0000-4000-a000-00000000b007','Got the SAML metadata from the vendor. Their entityID does not match what is in their docs — opened a ticket on their side.', now() - interval '7 days 2 hours'),
('00000000-0000-4000-a004-000000c00006','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'00000000-0000-4000-a000-00000000b005','Once SAML is sorted we still need SCIM. Heads up that their SCIM endpoint only supports SET semantics, not PATCH, so deprovisioning will be a full resync.', now() - interval '5 days 4 hours'),
('00000000-0000-4000-a004-000000c00007','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'00000000-0000-4000-a000-00000000b007','Vendor fixed the entityID. SSO login works for the test group. Blocking on the group-to-role mapping decision from the rollout team.', now() - interval '2 days 8 hours')
on conflict (id) do nothing;

-- TOOLX-9 (IT) Procure & assign licenses [done]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00008','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'00000000-0000-4000-a000-00000000b007','PO went through Procurement. We have 120 seats on the annual tier.', now() - interval '8 days 5 hours'),
('00000000-0000-4000-a004-000000c00009','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'00000000-0000-4000-a000-00000000b005','Licenses keyed in and assigned to the pilot cohort. Marking this done — any new joiners get pulled from the remaining 40 seats.', now() - interval '6 days 2 hours')
on conflict (id) do nothing;

-- TOOLX-17 (Security) Penetration test sign-off [urgent]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00010','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'00000000-0000-4000-a000-00000000b006','Pen test report is in. Two highs and four mediums. The highs are an IDOR on the export endpoint and a missing rate limit on login.', now() - interval '7 days 7 hours'),
('00000000-0000-4000-a004-000000c00011','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'ecdac319-fee9-43fd-bd04-82823d6f5d75','I can confirm the IDOR — the object check is happening after the data fetch. Flagged it to Engineering. Login rate limit should be a quick config on the LB.', now() - interval '5 days 9 hours'),
('00000000-0000-4000-a004-000000c00012','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5','We are not signing off until both highs are remediated and retested. @[[ecdac319-fee9-43fd-bd04-82823d6f5d75]] will own the retest window once Eng confirms the fix is deployed.', now() - interval '3 days 4 hours'),
('00000000-0000-4000-a004-000000c00013','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'21642317-9162-4aec-be6d-1d2b9e6d9461','IDOR fix is on staging now. Rate limit config is live. Scheduling the retest for Thursday.', now() - interval '1 days 2 hours')
on conflict (id) do nothing;

-- TOOLX-18 (Security) Review data-flow diagrams
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00014','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'00000000-0000-4000-a000-00000000b006','The vendor DFD does not show where they store the audit logs. We need that clarified before this clears review.', now() - interval '6 days 6 hours'),
('00000000-0000-4000-a004-000000c00015','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'00000000-0000-4000-a000-00000000b007','Confirmed audit logs sit in the same region as the primary DB. No cross-border transfer, so Legal should be fine on this.', now() - interval '4 days 3 hours'),
('00000000-0000-4000-a004-000000c00016','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'ecdac319-fee9-43fd-bd04-82823d6f5d75','Updated the diagram with the log flow and the encryption-at-rest annotation. Ready for a second pair of eyes.', now() - interval '2 days 5 hours')
on conflict (id) do nothing;

-- TOOLX-21 (HR/Training) Prepare rollout training plan
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00017','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'00000000-0000-4000-a000-00000000b004','Drafted a three-track plan: admins, power users, and everyone-else. Admins get a live session, the rest get a 10-min recorded walkthrough.', now() - interval '6 days 8 hours'),
('00000000-0000-4000-a004-000000c00018','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'00000000-0000-4000-a000-00000000b004','Need the final SSO login steps from IT before I can record the walkthrough — do not want to reshoot it.', now() - interval '3 days 7 hours'),
('00000000-0000-4000-a004-000000c00019','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'00000000-0000-4000-a000-00000000b005','SSO steps will be locked once TOOLX-14 closes. I will send you screenshots of the actual login flow this week.', now() - interval '1 days 9 hours')
on conflict (id) do nothing;

-- WEB-1 (Marketing) Brief & messaging signed off [done]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00020','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'00000000-0000-4000-a000-00000000b004','Latest messaging doc trims the hero line to seven words. Much punchier. @[[00000000-0000-4000-a000-00000000b001]] can you give the final yes so Design can start?', now() - interval '8 days 2 hours'),
('00000000-0000-4000-a004-000000c00021','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'00000000-0000-4000-a000-00000000b001','Approved. Love the new hero line. Signing this off so the Design and Eng workstreams can kick off.', now() - interval '7 days 1 hours')
on conflict (id) do nothing;

-- WEB-141 (Engineering) Build responsive nav & header [doing]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00022','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'00000000-0000-4000-a000-00000000b010','Nav is built and matches the Figma at desktop. The mobile drawer animation is janky on iOS Safari — looking into the transform repaint.', now() - interval '6 days 4 hours'),
('00000000-0000-4000-a004-000000c00023','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'00000000-0000-4000-a000-00000000b008','Try will-change on the drawer wrapper, that fixed a similar repaint for us before. Also the focus trap is missing — keyboard users can tab behind the open drawer.', now() - interval '4 days 7 hours'),
('00000000-0000-4000-a004-000000c00024','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'00000000-0000-4000-a000-00000000b010','Both fixed — will-change smoothed it out and focus trap is in. @[[cc5a2290-8676-41c5-a54a-3d1adb5b587b]] mind a quick review on the branch before I open the PR?', now() - interval '1 days 11 hours')
on conflict (id) do nothing;

-- WEB-146 (Engineering) Wire CTA to sign-up flow [review]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00025','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'00000000-0000-4000-a000-00000000b009','CTA now routes to the sign-up flow with the campaign UTM preserved through the redirect. PR is up for review.', now() - interval '5 days 6 hours'),
('00000000-0000-4000-a004-000000c00026','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'72d5983f-a8fd-438e-b465-269dea720734','Reviewing now. One thing — if the user is already signed in, the CTA still sends them to sign-up. Should it deep-link to the app instead?', now() - interval '3 days 3 hours'),
('00000000-0000-4000-a004-000000c00027','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'00000000-0000-4000-a000-00000000b009','Good catch. Added the signed-in check — it now sends authenticated users straight to the dashboard. Pushed an update.', now() - interval '2 days 1 hours')
on conflict (id) do nothing;

-- WEB-150 (Engineering) Integrate CMS & content API
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00028','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'00000000-0000-4000-a000-00000000b008','CMS schema is modeled — pages, blocks, and a reusable CTA component. Pulling content via the read API with ISR on a 60s revalidate.', now() - interval '6 days 9 hours'),
('00000000-0000-4000-a004-000000c00029','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'87ec869e-bc5f-4521-b23e-22d54e56129a','The preview API needs a draft token though — right now editors cannot see unpublished changes. Blocking the Marketing handoff until that is wired.', now() - interval '4 days 2 hours'),
('00000000-0000-4000-a004-000000c00030','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'00000000-0000-4000-a000-00000000b008','Draft preview is in behind a signed token. Marketing can now see unpublished content on the preview domain.', now() - interval '1 days 6 hours')
on conflict (id) do nothing;

-- ERP-44 (IT) Legacy data mapping [high]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00031','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'00000000-0000-4000-a000-00000000b005','Mapped about 60% of the legacy customer and vendor tables. The old system stored phone numbers in three different formats — normalizing on E.164.', now() - interval '7 days 5 hours'),
('00000000-0000-4000-a004-000000c00032','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'00000000-0000-4000-a000-00000000b007','Watch the cost-center codes — Finance reuses retired codes for archived entities. We need a rule to suffix those or we get collisions.', now() - interval '5 days 1 hours'),
('00000000-0000-4000-a004-000000c00033','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'00000000-0000-4000-a000-00000000b003','Added the suffix rule for retired cost centers. Mapping doc is at 85%. Remaining gaps are the custom UDF fields nobody seems to own.', now() - interval '2 days 7 hours')
on conflict (id) do nothing;

-- ERP-58 (IT) Build data validation pipeline [urgent]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00034','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'00000000-0000-4000-a000-00000000b005','Validation pipeline runs the mapped extracts through schema, referential, and business-rule checks. First dry run flagged 12k orphaned order lines.', now() - interval '6 days 3 hours'),
('00000000-0000-4000-a004-000000c00035','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'00000000-0000-4000-a000-00000000b007','Those orphans are mostly closed orders from before 2019. Can we exclude pre-2019 closed records from the migration scope entirely?', now() - interval '4 days 8 hours'),
('00000000-0000-4000-a004-000000c00036','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'00000000-0000-4000-a000-00000000b003','Scope decision needs Finance and Operations to agree. Until then I have the pipeline quarantining those rows rather than failing the whole batch.', now() - interval '2 days 4 hours'),
('00000000-0000-4000-a004-000000c00037','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'00000000-0000-4000-a000-00000000b005','Operations confirmed pre-2019 closed orders are archive-only. Excluding them — orphan count drops to ~400 real issues. Much more manageable.', now() - interval '14 hours')
on conflict (id) do nothing;

-- ERP-61 (Engineering) Integration test harness [med]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00038','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'00000000-0000-4000-a000-00000000b008','Harness can stand up a disposable ERP sandbox per test run via the vendor API. Each run seeds a known dataset then asserts against the integration endpoints.', now() - interval '6 days 7 hours'),
('00000000-0000-4000-a004-000000c00039','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'00000000-0000-4000-a000-00000000b010','Sandbox provisioning takes ~8 min though, which is too slow for CI on every push. Can we pool a few warm sandboxes and reset state instead of recreating?', now() - interval '3 days 9 hours'),
('00000000-0000-4000-a004-000000c00040','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'00000000-0000-4000-a000-00000000b008','Pooling works — three warm sandboxes with a state-reset fixture. Run time is down to under 90 seconds.', now() - interval '20 hours')
on conflict (id) do nothing;

-- ERP-66 (Operations) Cutover runbook draft [low]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00041','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'00000000-0000-4000-a000-00000000b005','First draft of the cutover runbook is up. T-minus checklist starts at 48 hours with the final data freeze.', now() - interval '5 days 5 hours'),
('00000000-0000-4000-a004-000000c00042','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'00000000-0000-4000-a000-00000000b007','We need an explicit rollback decision point. If validation fails post-cutover, who calls it and by when? Suggest a go/no-go gate at T+4h.', now() - interval '3 days 2 hours'),
('00000000-0000-4000-a004-000000c00043','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'00000000-0000-4000-a000-00000000b005','Added the T+4h go/no-go gate with named owners and a rollback procedure. Still need IT to fill in the DNS and integration cutover steps.', now() - interval '1 days 3 hours')
on conflict (id) do nothing;

-- ISO-2 (Operations) Collect process evidence [doing, high]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00044','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'00000000-0000-4000-a000-00000000b005','Collected change-management and incident records for the last two quarters. The auditor wants evidence the process was actually followed, not just that it exists.', now() - interval '7 days 1 hours'),
('00000000-0000-4000-a004-000000c00045','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'00000000-0000-4000-a000-00000000b004','For each control I am attaching a sample plus the ticket trail showing approvals. The gap is access reviews — we have no signed record for Q1.', now() - interval '4 days 5 hours'),
('00000000-0000-4000-a004-000000c00046','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'00000000-0000-4000-a000-00000000b005','Reconstructed the Q1 access review from the IAM export and got it counter-signed retroactively with a note. Auditor accepted it as compensating evidence.', now() - interval '1 days 7 hours')
on conflict (id) do nothing;

-- ISO-3 (Legal) Policy attestations [med]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00047','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'00000000-0000-4000-a000-00000000b009','Updated the Acceptable Use and Data Handling policies to the new template. Sent for attestation to all staff via the HR portal.', now() - interval '6 days 5 hours'),
('00000000-0000-4000-a004-000000c00048','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'00000000-0000-4000-a000-00000000b009','Attestation rate is at 78%. The 22% who have not signed are mostly contractors whose accounts are not in the HR portal.', now() - interval '3 days 6 hours'),
('00000000-0000-4000-a004-000000c00049','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'00000000-0000-4000-a000-00000000b004','I can push the contractor attestations through the IT onboarding flow instead. Will coordinate with their managers to chase the stragglers this week.', now() - interval '1 days 4 hours')
on conflict (id) do nothing;

-- RELO-1 (Operations) Site shortlist approved [done]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00050','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'00000000-0000-4000-a000-00000000b005','Narrowed it to three sites: the Harbor District floor, the Midtown tower, and the suburban campus. Harbor scores best on commute and cost.', now() - interval '8 days 4 hours'),
('00000000-0000-4000-a004-000000c00051','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'00000000-0000-4000-a000-00000000b002','Agreed on Harbor and Midtown as the two to pursue. Dropping the suburban campus — too far from the transit hub. Approving the shortlist.', now() - interval '7 days 2 hours')
on conflict (id) do nothing;

-- RELO-2 (Facilities) Fit-out plan on hold pending lease
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00052','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'00000000-0000-4000-a000-00000000b007','Have a draft fit-out: 60% open desks, 6 meeting rooms, 2 focus pods per floor. But I cannot commit the contractor until the lease is signed.', now() - interval '6 days 1 hours'),
('00000000-0000-4000-a004-000000c00053','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'00000000-0000-4000-a000-00000000b005','Understood. Lease is in final negotiation on RELO-3. Keep the plan warm so we can move the day it is signed — long lead items are the glass partitions.', now() - interval '4 days 4 hours'),
('00000000-0000-4000-a004-000000c00054','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'00000000-0000-4000-a000-00000000b007','Pre-ordered nothing but got firm quotes locked for 30 days so the budget number does not move. Parking this until lease signature.', now() - interval '2 days 2 hours')
on conflict (id) do nothing;

-- RELO-3 (Legal) Negotiate lease terms [doing, urgent]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00055','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'00000000-0000-4000-a000-00000000b009','Landlord came back on the Harbor site. They want a 7-year term, we want 5 with a break clause at 3. The escalation cap is the bigger fight — they proposed 5% annual.', now() - interval '7 days 6 hours'),
('00000000-0000-4000-a004-000000c00056','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'00000000-0000-4000-a000-00000000b002','5% annual is a non-starter for the board. Push for CPI-linked, cap at 3%. We will give on the term length if they move on escalation.', now() - interval '5 days 3 hours'),
('00000000-0000-4000-a004-000000c00057','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'00000000-0000-4000-a000-00000000b009','They accepted CPI-linked with a 3.5% cap and a break clause at year 4. Term is 6 years. Drafting the redline now — should have it for board review Friday.', now() - interval '2 days 9 hours')
on conflict (id) do nothing;

-- ONB-2 (IT) Provision accounts & devices [doing, high]
insert into public.comment (id, org_id, task_id, author_id, body, created_at) values
('00000000-0000-4000-a004-000000c00058','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'00000000-0000-4000-a000-00000000b005','New-hire batch is 8 people starting the 15th. Laptops imaged, but two of the standing-desk requests came in late so those will ship a few days after.', now() - interval '6 days 2 hours'),
('00000000-0000-4000-a004-000000c00059','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'00000000-0000-4000-a000-00000000b007','Accounts created and added to the default groups. One of them is a rehire — their old account was only disabled not deleted, so I merged rather than recreated.', now() - interval '4 days 1 hours'),
('00000000-0000-4000-a004-000000c00060','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'00000000-0000-4000-a000-00000000b005','MDM enrollment is the last step. Waiting on HR to confirm which two are remote so I send those laptops pre-enrolled instead of doing it day one.', now() - interval '1 days 8 hours')
on conflict (id) do nothing;

-- ============================================================
-- CHECKLIST ITEMS (id counter: l0000NNN)
-- ============================================================

-- TOOLX-12 (IT) Provision production environment
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00001','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'Create prod VPC and subnets', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '8 days 1 hours'),
('00000000-0000-4000-a004-000000d00002','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'Submit firewall change request for 443', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '8 days'),
('00000000-0000-4000-a004-000000d00003','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'Stand up load balancer and health checks', true,'00000000-0000-4000-a000-00000000b005',3, now() - interval '6 days 5 hours'),
('00000000-0000-4000-a004-000000d00004','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'Point staging DNS at new LB and smoke test', true,'72d5983f-a8fd-438e-b465-269dea720734',4, now() - interval '4 days 7 hours'),
('00000000-0000-4000-a004-000000d00005','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-12'),'Cut over prod DNS after Security sign-off', false,'00000000-0000-4000-a000-00000000b005',5, now() - interval '4 days 6 hours')
on conflict (id) do nothing;

-- TOOLX-14 (IT) Configure SSO & SCIM provisioning
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00006','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'Obtain SAML metadata from vendor', true,'00000000-0000-4000-a000-00000000b007',1, now() - interval '7 days 4 hours'),
('00000000-0000-4000-a004-000000d00007','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'Configure SP and test login for pilot group', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '5 days 5 hours'),
('00000000-0000-4000-a004-000000d00008','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'Define group-to-role mapping', false,'00000000-0000-4000-a000-00000000b005',3, now() - interval '4 days'),
('00000000-0000-4000-a004-000000d00009','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'Wire SCIM provisioning endpoint', false,'00000000-0000-4000-a000-00000000b005',4, now() - interval '3 days 2 hours'),
('00000000-0000-4000-a004-000000d00010','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-14'),'Test deprovisioning via full resync', false,null,5, now() - interval '3 days 1 hours')
on conflict (id) do nothing;

-- TOOLX-9 (IT) Procure & assign licenses [done]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00011','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'Raise PO for 120 annual seats', true,'00000000-0000-4000-a000-00000000b007',1, now() - interval '8 days 6 hours'),
('00000000-0000-4000-a004-000000d00012','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'Receive and key in license keys', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '7 days'),
('00000000-0000-4000-a004-000000d00013','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'Assign seats to pilot cohort', true,'00000000-0000-4000-a000-00000000b005',3, now() - interval '6 days 3 hours'),
('00000000-0000-4000-a004-000000d00014','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-9'),'Document remaining seat pool for new joiners', true,'00000000-0000-4000-a000-00000000b005',4, now() - interval '6 days 1 hours')
on conflict (id) do nothing;

-- TOOLX-17 (Security) Penetration test sign-off
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00015','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'Receive and triage pen test report', true,'00000000-0000-4000-a000-00000000b006',1, now() - interval '7 days 6 hours'),
('00000000-0000-4000-a004-000000d00016','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'Confirm IDOR finding on export endpoint', true,'ecdac319-fee9-43fd-bd04-82823d6f5d75',2, now() - interval '5 days 8 hours'),
('00000000-0000-4000-a004-000000d00017','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'Add login rate limit at the load balancer', true,'ecdac319-fee9-43fd-bd04-82823d6f5d75',3, now() - interval '3 days 5 hours'),
('00000000-0000-4000-a004-000000d00018','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'Verify IDOR fix deployed to staging', false,'21642317-9162-4aec-be6d-1d2b9e6d9461',4, now() - interval '1 days 3 hours'),
('00000000-0000-4000-a004-000000d00019','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-17'),'Run retest and issue sign-off letter', false,'f1dca9bb-53d6-4f12-9b45-c02e3eee01c5',5, now() - interval '1 days 1 hours')
on conflict (id) do nothing;

-- TOOLX-18 (Security) Review data-flow diagrams
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00020','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'Walk through vendor DFD with Security', true,'00000000-0000-4000-a000-00000000b006',1, now() - interval '6 days 7 hours'),
('00000000-0000-4000-a004-000000d00021','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'Confirm audit log storage region', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '4 days 4 hours'),
('00000000-0000-4000-a004-000000d00022','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'Annotate encryption-at-rest on diagram', true,'ecdac319-fee9-43fd-bd04-82823d6f5d75',3, now() - interval '2 days 6 hours'),
('00000000-0000-4000-a004-000000d00023','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-18'),'Second reviewer approval', false,'00000000-0000-4000-a000-00000000b006',4, now() - interval '2 days 4 hours')
on conflict (id) do nothing;

-- TOOLX-21 (HR/Training) Prepare rollout training plan
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00024','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'Draft three-track training plan', true,'00000000-0000-4000-a000-00000000b004',1, now() - interval '6 days 9 hours'),
('00000000-0000-4000-a004-000000d00025','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'Book live admin session room and calendar', true,'00000000-0000-4000-a000-00000000b004',2, now() - interval '4 days 5 hours'),
('00000000-0000-4000-a004-000000d00026','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'Record 10-minute end-user walkthrough', false,'00000000-0000-4000-a000-00000000b004',3, now() - interval '3 days 6 hours'),
('00000000-0000-4000-a004-000000d00027','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'Write quick-reference one-pager', false,null,4, now() - interval '3 days 4 hours'),
('00000000-0000-4000-a004-000000d00028','00000000-0000-4000-a000-000000000001',(select id from public.task where key='TOOLX-21'),'Schedule comms announcement before go-live', false,'00000000-0000-4000-a000-00000000b004',5, now() - interval '3 days 3 hours')
on conflict (id) do nothing;

-- WEB-1 (Marketing) Brief & messaging signed off [done]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00029','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'Draft core messaging and value props', true,'00000000-0000-4000-a000-00000000b004',1, now() - interval '8 days 5 hours'),
('00000000-0000-4000-a004-000000d00030','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'Tighten hero line to seven words', true,'00000000-0000-4000-a000-00000000b004',2, now() - interval '8 days 3 hours'),
('00000000-0000-4000-a004-000000d00031','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'Circulate brief for stakeholder review', true,'00000000-0000-4000-a000-00000000b004',3, now() - interval '7 days 6 hours'),
('00000000-0000-4000-a004-000000d00032','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-1'),'Get final sign-off from Admin', true,'00000000-0000-4000-a000-00000000b001',4, now() - interval '7 days 1 hours')
on conflict (id) do nothing;

-- WEB-141 (Engineering) Build responsive nav & header
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00033','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'Build desktop nav to match Figma', true,'00000000-0000-4000-a000-00000000b010',1, now() - interval '6 days 5 hours'),
('00000000-0000-4000-a004-000000d00034','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'Implement mobile drawer', true,'00000000-0000-4000-a000-00000000b010',2, now() - interval '5 days 8 hours'),
('00000000-0000-4000-a004-000000d00035','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'Fix iOS Safari drawer repaint jank', true,'00000000-0000-4000-a000-00000000b010',3, now() - interval '2 days 6 hours'),
('00000000-0000-4000-a004-000000d00036','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'Add focus trap and keyboard nav', true,'00000000-0000-4000-a000-00000000b010',4, now() - interval '1 days 12 hours'),
('00000000-0000-4000-a004-000000d00037','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-141'),'Open PR for review', false,'00000000-0000-4000-a000-00000000b010',5, now() - interval '1 days 10 hours')
on conflict (id) do nothing;

-- WEB-146 (Engineering) Wire CTA to sign-up flow [review]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00038','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'Route CTA buttons to sign-up flow', true,'00000000-0000-4000-a000-00000000b009',1, now() - interval '5 days 7 hours'),
('00000000-0000-4000-a004-000000d00039','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'Preserve campaign UTM through redirect', true,'00000000-0000-4000-a000-00000000b009',2, now() - interval '5 days 5 hours'),
('00000000-0000-4000-a004-000000d00040','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'Handle already-signed-in users', true,'00000000-0000-4000-a000-00000000b009',3, now() - interval '2 days 2 hours'),
('00000000-0000-4000-a004-000000d00041','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'Add analytics event on CTA click', false,'00000000-0000-4000-a000-00000000b008',4, now() - interval '2 days'),
('00000000-0000-4000-a004-000000d00042','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-146'),'Merge after review approval', false,null,5, now() - interval '1 days 23 hours')
on conflict (id) do nothing;

-- WEB-150 (Engineering) Integrate CMS & content API
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00043','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'Model CMS schema: pages, blocks, CTA', true,'00000000-0000-4000-a000-00000000b008',1, now() - interval '6 days 10 hours'),
('00000000-0000-4000-a004-000000d00044','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'Fetch content via read API with ISR', true,'00000000-0000-4000-a000-00000000b008',2, now() - interval '5 days 3 hours'),
('00000000-0000-4000-a004-000000d00045','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'Wire draft preview with signed token', true,'00000000-0000-4000-a000-00000000b008',3, now() - interval '1 days 7 hours'),
('00000000-0000-4000-a004-000000d00046','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'Map remaining content types', false,'00000000-0000-4000-a000-00000000b009',4, now() - interval '1 days 5 hours'),
('00000000-0000-4000-a004-000000d00047','00000000-0000-4000-a000-000000000001',(select id from public.task where key='WEB-150'),'Hand off editing guide to Marketing', false,null,5, now() - interval '1 days 4 hours')
on conflict (id) do nothing;

-- ERP-44 (IT) Legacy data mapping
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00048','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'Inventory legacy tables in scope', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '7 days 6 hours'),
('00000000-0000-4000-a004-000000d00049','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'Map customer and vendor master data', true,'00000000-0000-4000-a000-00000000b005',2, now() - interval '6 days'),
('00000000-0000-4000-a004-000000d00050','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'Normalize phone numbers to E.164', true,'00000000-0000-4000-a000-00000000b005',3, now() - interval '5 days 4 hours'),
('00000000-0000-4000-a004-000000d00051','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'Add suffix rule for retired cost centers', true,'00000000-0000-4000-a000-00000000b003',4, now() - interval '2 days 8 hours'),
('00000000-0000-4000-a004-000000d00052','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-44'),'Resolve ownerless custom UDF fields', false,'00000000-0000-4000-a000-00000000b007',5, now() - interval '2 days 6 hours')
on conflict (id) do nothing;

-- ERP-58 (IT) Build data validation pipeline [urgent]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00053','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Build schema and referential checks', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '6 days 4 hours'),
('00000000-0000-4000-a004-000000d00054','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Add business-rule validations', true,'00000000-0000-4000-a000-00000000b005',2, now() - interval '6 days 2 hours'),
('00000000-0000-4000-a004-000000d00055','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Run first dry-run against mapped extracts', true,'00000000-0000-4000-a000-00000000b003',3, now() - interval '6 days'),
('00000000-0000-4000-a004-000000d00056','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Quarantine orphaned rows instead of failing batch', true,'00000000-0000-4000-a000-00000000b003',4, now() - interval '4 days 6 hours'),
('00000000-0000-4000-a004-000000d00057','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Apply pre-2019 closed-order exclusion rule', true,'00000000-0000-4000-a000-00000000b005',5, now() - interval '12 hours'),
('00000000-0000-4000-a004-000000d00058','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-58'),'Produce validation report for sign-off', false,'00000000-0000-4000-a000-00000000b005',6, now() - interval '10 hours')
on conflict (id) do nothing;

-- ERP-61 (Engineering) Integration test harness
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00059','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'Provision disposable ERP sandbox via vendor API', true,'00000000-0000-4000-a000-00000000b008',1, now() - interval '6 days 8 hours'),
('00000000-0000-4000-a004-000000d00060','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'Seed known dataset for each run', true,'00000000-0000-4000-a000-00000000b008',2, now() - interval '5 days 2 hours'),
('00000000-0000-4000-a004-000000d00061','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'Pool warm sandboxes with state-reset fixture', true,'00000000-0000-4000-a000-00000000b010',3, now() - interval '22 hours'),
('00000000-0000-4000-a004-000000d00062','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'Add assertions for integration endpoints', false,'00000000-0000-4000-a000-00000000b008',4, now() - interval '20 hours'),
('00000000-0000-4000-a004-000000d00063','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-61'),'Wire harness into CI on push', false,'00000000-0000-4000-a000-00000000b008',5, now() - interval '18 hours')
on conflict (id) do nothing;

-- ERP-66 (Operations) Cutover runbook draft
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00064','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'Draft T-minus 48h data freeze checklist', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '5 days 6 hours'),
('00000000-0000-4000-a004-000000d00065','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'Define T+4h go/no-go gate with owners', true,'00000000-0000-4000-a000-00000000b005',2, now() - interval '2 days 8 hours'),
('00000000-0000-4000-a004-000000d00066','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'Document rollback procedure', true,'00000000-0000-4000-a000-00000000b005',3, now() - interval '1 days 4 hours'),
('00000000-0000-4000-a004-000000d00067','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'Add IT DNS and integration cutover steps', false,'00000000-0000-4000-a000-00000000b005',4, now() - interval '1 days 2 hours'),
('00000000-0000-4000-a004-000000d00068','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ERP-66'),'Dry-run the runbook with stakeholders', false,null,5, now() - interval '1 days 1 hours')
on conflict (id) do nothing;

-- ISO-2 (Operations) Collect process evidence
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00069','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'Gather change-management records (2 quarters)', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '7 days 2 hours'),
('00000000-0000-4000-a004-000000d00070','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'Gather incident response records', true,'00000000-0000-4000-a000-00000000b005',2, now() - interval '6 days 5 hours'),
('00000000-0000-4000-a004-000000d00071','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'Attach sample plus ticket trail per control', true,'00000000-0000-4000-a000-00000000b004',3, now() - interval '4 days 6 hours'),
('00000000-0000-4000-a004-000000d00072','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'Reconstruct Q1 access review from IAM export', true,'00000000-0000-4000-a000-00000000b005',4, now() - interval '1 days 8 hours'),
('00000000-0000-4000-a004-000000d00073','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-2'),'Package evidence index for auditor', false,'00000000-0000-4000-a000-00000000b004',5, now() - interval '1 days 6 hours')
on conflict (id) do nothing;

-- ISO-3 (Legal) Policy attestations
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00074','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'Update Acceptable Use policy to new template', true,'00000000-0000-4000-a000-00000000b009',1, now() - interval '6 days 6 hours'),
('00000000-0000-4000-a004-000000d00075','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'Update Data Handling policy', true,'00000000-0000-4000-a000-00000000b009',2, now() - interval '6 days 4 hours'),
('00000000-0000-4000-a004-000000d00076','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'Send attestation campaign via HR portal', true,'00000000-0000-4000-a000-00000000b009',3, now() - interval '6 days'),
('00000000-0000-4000-a004-000000d00077','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'Route contractor attestations through IT onboarding', false,'00000000-0000-4000-a000-00000000b004',4, now() - interval '1 days 4 hours'),
('00000000-0000-4000-a004-000000d00078','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ISO-3'),'Chase remaining unsigned staff to 100%', false,'00000000-0000-4000-a000-00000000b004',5, now() - interval '1 days 2 hours')
on conflict (id) do nothing;

-- RELO-1 (Operations) Site shortlist approved [done]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00079','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'Score candidate sites on commute and cost', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '8 days 5 hours'),
('00000000-0000-4000-a004-000000d00080','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'Tour Harbor, Midtown, and suburban sites', true,'00000000-0000-4000-a000-00000000b005',2, now() - interval '8 days'),
('00000000-0000-4000-a004-000000d00081','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'Drop suburban site for transit distance', true,'00000000-0000-4000-a000-00000000b002',3, now() - interval '7 days 3 hours'),
('00000000-0000-4000-a004-000000d00082','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-1'),'Get shortlist approval from shareholder', true,'00000000-0000-4000-a000-00000000b002',4, now() - interval '7 days 2 hours')
on conflict (id) do nothing;

-- RELO-2 (Facilities) Fit-out plan on hold pending lease
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00083','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'Draft floor layout (open desks, rooms, pods)', true,'00000000-0000-4000-a000-00000000b007',1, now() - interval '6 days 2 hours'),
('00000000-0000-4000-a004-000000d00084','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'Identify long-lead items (glass partitions)', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '4 days 5 hours'),
('00000000-0000-4000-a004-000000d00085','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'Lock firm contractor quotes for 30 days', true,'00000000-0000-4000-a000-00000000b007',3, now() - interval '2 days 3 hours'),
('00000000-0000-4000-a004-000000d00086','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'Commit contractor once lease is signed', false,'00000000-0000-4000-a000-00000000b007',4, now() - interval '2 days 1 hours'),
('00000000-0000-4000-a004-000000d00087','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-2'),'Schedule fit-out against move-in date', false,null,5, now() - interval '2 days')
on conflict (id) do nothing;

-- RELO-3 (Legal) Negotiate lease terms [urgent]
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00088','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'Review landlord opening term sheet', true,'00000000-0000-4000-a000-00000000b009',1, now() - interval '7 days 7 hours'),
('00000000-0000-4000-a004-000000d00089','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'Counter on escalation cap (CPI-linked, 3%)', true,'00000000-0000-4000-a000-00000000b009',2, now() - interval '5 days 2 hours'),
('00000000-0000-4000-a004-000000d00090','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'Negotiate break clause and term length', true,'00000000-0000-4000-a000-00000000b009',3, now() - interval '3 days'),
('00000000-0000-4000-a004-000000d00091','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'Draft redline for board review', false,'00000000-0000-4000-a000-00000000b009',4, now() - interval '2 days 8 hours'),
('00000000-0000-4000-a004-000000d00092','00000000-0000-4000-a000-000000000001',(select id from public.task where key='RELO-3'),'Obtain shareholder sign-off on final terms', false,'00000000-0000-4000-a000-00000000b002',5, now() - interval '2 days 6 hours')
on conflict (id) do nothing;

-- ONB-2 (IT) Provision accounts & devices
insert into public.checklist_item (id, org_id, task_id, body, done, assignee_id, position, created_at) values
('00000000-0000-4000-a004-000000d00093','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Image 8 laptops for new-hire batch', true,'00000000-0000-4000-a000-00000000b005',1, now() - interval '6 days 3 hours'),
('00000000-0000-4000-a004-000000d00094','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Create accounts and add to default groups', true,'00000000-0000-4000-a000-00000000b007',2, now() - interval '4 days 2 hours'),
('00000000-0000-4000-a004-000000d00095','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Merge rehire account instead of recreating', true,'00000000-0000-4000-a000-00000000b007',3, now() - interval '4 days'),
('00000000-0000-4000-a004-000000d00096','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Confirm remote hires for pre-enrolled shipping', false,'00000000-0000-4000-a000-00000000b005',4, now() - interval '1 days 9 hours'),
('00000000-0000-4000-a004-000000d00097','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Complete MDM enrollment for all devices', false,'00000000-0000-4000-a000-00000000b005',5, now() - interval '1 days 7 hours'),
('00000000-0000-4000-a004-000000d00098','00000000-0000-4000-a000-000000000001',(select id from public.task where key='ONB-2'),'Ship late standing-desk requests', false,'00000000-0000-4000-a000-00000000b007',6, now() - interval '1 days 6 hours')
on conflict (id) do nothing;


-- ===================================================================================
-- DOMAIN 5: New tasks (My Work + fuller boards)
-- ===================================================================================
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


-- ===================================================================================
-- DOMAIN 6: Meetings + participants
-- ===================================================================================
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
