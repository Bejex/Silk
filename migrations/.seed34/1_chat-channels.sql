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