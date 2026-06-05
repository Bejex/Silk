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