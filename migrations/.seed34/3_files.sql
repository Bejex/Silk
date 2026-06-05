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