-- 2_enums.sql
-- Canonical enum vocabularies reused across tables and surfaced to the typed client.

-- Postgres (runs):
create type public.org_role          as enum ('shareholder','admin','member');
create type public.dept_role         as enum ('owner','pm','member');
create type public.user_status       as enum ('active','invited','disabled');
create type public.project_health    as enum ('on_track','at_risk','off_track');
create type public.project_status    as enum ('active','archived');
create type public.workstream_status as enum ('not_started','waiting','in_progress','done','blocked');
create type public.task_status       as enum ('todo','doing','review','done');
create type public.task_priority     as enum ('low','med','high','urgent');
create type public.dependency_type   as enum ('blocks','handoff','approval');
create type public.handoff_kind      as enum ('handoff','approval');
create type public.handoff_status    as enum ('pending','accepted','in_progress','approved','rejected','changes_requested');
create type public.activity_scope    as enum ('task','handoff','project','department','workstream');

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   -- ClickHouse models these as Enum8 columns on each table, e.g.:
   -- org_role Enum8('shareholder'=1,'admin'=2,'member'=3)
   -- task_status Enum8('todo'=1,'doing'=2,'review'=3,'done'=4)
   -- (there are no standalone CREATE TYPE enums; the enum lives in the column definition.) */

/* DOWN (reference only — DO NOT UNCOMMENT):
   drop type if exists public.activity_scope, public.handoff_status, public.handoff_kind,
     public.dependency_type, public.task_priority, public.task_status, public.workstream_status,
     public.project_status, public.project_health, public.user_status, public.dept_role, public.org_role; */
