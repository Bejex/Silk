-- 43_call_ended_message.sql
-- When a call (huddle or scheduled meeting) ends, drop a single is_system message into its
-- linked conversation summarizing the call — like WhatsApp/Slack "Call ended · 23 min · Alice,
-- Bob, Carol". This reuses the EXISTING is_system plain-message pattern (identical to the
-- "X started a call" line from 27), so there is NO new UI: MessageGroup renders it as an ordinary
-- author-grouped line keyed on author_id, and useRealtimeMessages surfaces it live for everyone.
--
-- This re-creates public.meeting_lifecycle() with ONE additive branch in the became_ended path
-- (a chat summary message when new.conversation_id is not null). Every prior branch — became_live
-- announce, became_ended project-activity, notes-surfaced — is preserved verbatim. The trigger
-- meeting_lifecycle_aiu already points at this function, so no trigger is recreated.
--
-- Safety: the message insert never writes the meeting row, so there is no trigger recursion;
-- message_notify() (25) returns early on is_system, so this never double-notifies; v_became_ended
-- is true only on the single live->ended transition (leave_meeting, 26), so it fires exactly once.

-- Postgres (runs):

create or replace function public.meeting_lifecycle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_became_live  boolean := new.status = 'live' and (tg_op = 'INSERT' or old.status is distinct from 'live');
  v_became_ended boolean := new.status = 'ended' and (tg_op = 'UPDATE' and old.status is distinct from 'ended');
  v_notes_set    boolean := new.notes is not null and btrim(new.notes) <> ''
                            and (tg_op = 'INSERT' or old.notes is distinct from new.notes);
  v_kind public.conversation_kind;
  r record;
  -- ended-summary locals
  v_joined int;     -- how many participants actually entered the room
  v_names  text;    -- "Alice, Bob, Carol"
  v_secs   numeric; -- call duration in seconds (null when started_at is null)
  v_mins   int;     -- total whole minutes (for the "H hr M min" form)
  v_dur    text;    -- "23 min" / "1 hr 4 min" / "less than a minute" / null
  v_body   text;    -- composed message body
begin
  -- 2. announce a meeting that just went live
  if v_became_live then
    if new.conversation_id is not null then
      select kind into v_kind from public.conversation where id = new.conversation_id;
      if v_kind in ('channel_project','channel_department') then
        insert into public.message(org_id, conversation_id, author_id, body, is_system)
          values (new.org_id, new.conversation_id, new.created_by,
                  public.notif_name(new.created_by) || ' started a call', true);
      else
        for r in
          select cm.profile_id from public.conversation_member cm
          where cm.conversation_id = new.conversation_id and cm.profile_id is distinct from new.created_by
        loop
          if public.notif_wants_in_app(r.profile_id, 'meeting_started') then
            insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
              values (new.org_id, r.profile_id, new.created_by, 'meeting_started', null, new.id,
                      public.notif_name(new.created_by) || ' started a call', false);
          end if;
        end loop;
      end if;
    end if;
    -- scheduled invitees get a heads-up too (they may not be conversation members)
    if new.kind = 'scheduled' then
      for r in
        select mp.profile_id from public.meeting_participant mp
        where mp.meeting_id = new.id and mp.invite_status in ('invited','accepted')
          and mp.profile_id is distinct from new.created_by
      loop
        if public.notif_wants_in_app(r.profile_id, 'meeting_started') then
          insert into public.notification(org_id, recipient_id, actor_id, type, scope, scope_id, body, action)
            values (new.org_id, r.profile_id, new.created_by, 'meeting_started', null, new.id,
                    public.notif_name(new.created_by) || ' started "' || coalesce(new.title,'a meeting') || '"', false);
        end if;
      end loop;
    end if;
    -- project activity (activity_scope has no 'meeting' value; only record when project-linked)
    if new.project_id is not null then
      insert into public.activity(org_id, actor_id, type, scope, scope_id, payload)
        values (new.org_id, new.created_by, 'meeting_started', 'project', new.project_id,
                jsonb_build_object('meeting_id', new.id, 'title', new.title));
    end if;
  end if;

  -- 3. ended -> project activity (unchanged)
  if v_became_ended and new.project_id is not null then
    insert into public.activity(org_id, actor_id, type, scope, scope_id, payload)
      values (new.org_id, new.created_by, 'meeting_ended', 'project', new.project_id,
              jsonb_build_object('meeting_id', new.id, 'title', new.title));
  end if;

  -- 3b. ended -> chat summary message (NEW). One is_system "Call ended · <dur> · <names>" line
  -- into the linked conversation. Reuses the plain is_system pattern from the became_live branch
  -- above, so no frontend change is needed. Authored as new.created_by so it renders under a real
  -- name/avatar (author_id = null would render an "Unknown"/slate-avatar header). Works for DM,
  -- group, and channel conversations alike.
  if v_became_ended and new.conversation_id is not null then
    -- participants who actually entered the room (joined_at set), names in join order.
    select string_agg(public.notif_name(mp.profile_id), ', ' order by mp.joined_at, mp.created_at),
           count(*)
      into v_names, v_joined
      from public.meeting_participant mp
     where mp.meeting_id = new.id and mp.joined_at is not null;

    -- duration, formatted; omitted entirely when started_at is unknown.
    if new.started_at is not null then
      v_secs := extract(epoch from (coalesce(new.ended_at, now()) - new.started_at));
      if v_secs < 60 then
        v_dur := 'less than a minute';
      elsif v_secs < 3600 then
        v_dur := (floor(v_secs / 60))::int || ' min';
      else
        v_mins := (floor(v_secs / 60))::int;                  -- total whole minutes
        v_dur  := (v_mins / 60) || ' hr'
                  || case when v_mins % 60 > 0 then ' ' || (v_mins % 60) || ' min' else '' end;
      end if;
    else
      v_dur := null;
    end if;

    -- compose "Call ended[ · <dur>][ · <names>]". Names only when 2+ actually joined, so a solo
    -- start or an unanswered DM reads simply as "Call ended" (optionally with a duration).
    v_body := 'Call ended'
              || coalesce(' · ' || v_dur, '')
              || case when coalesce(v_joined, 0) >= 2 then ' · ' || v_names else '' end;

    insert into public.message(org_id, conversation_id, author_id, body, is_system)
      values (new.org_id, new.conversation_id, new.created_by, v_body, true);
  end if;

  -- 4. notes surfaced to the linked conversation (once, on first set / change)
  if v_notes_set and new.conversation_id is not null then
    insert into public.message(org_id, conversation_id, author_id, body, is_system)
      values (new.org_id, new.conversation_id, new.created_by,
              'Notes added to "' || coalesce(new.title,'the meeting') || '"', true);
  end if;

  return new;
end $$;

-- trigger-only function: no client role needs EXECUTE (runs as owner via the trigger).
-- Idempotent re-statement of the 27 grant; the trigger meeting_lifecycle_aiu is unchanged.
revoke execute on function public.meeting_lifecycle() from anon, authenticated, public;

/* ClickHouse equivalent (reference only — DO NOT UNCOMMENT / never runs):
   N/A — this is Postgres trigger logic. In a ClickHouse pipeline the "call ended" summary is an
   application-side insert performed when the meeting transitions to ended; the participant-name
   aggregation and duration formatting would be computed in the app or a materialized view. For
   reference the equivalent read that drives the summary would be:
   -- SELECT
   --   countIf(joined_at IS NOT NULL)                                              AS joined,
   --   arrayStringConcat(
   --     arraySort(x -> x.2, groupArrayIf((notif_name, joined_at), joined_at IS NOT NULL)).1,
   --     ', ')                                                                     AS names
   -- FROM meeting_participant WHERE meeting_id = {id};
*/

/* DOWN (reference only — DO NOT UNCOMMENT):
   -- Restore public.meeting_lifecycle() to its 27_meeting_notify.sql definition (no chat summary
   -- on ended). Re-run the CREATE OR REPLACE FUNCTION body from 27 verbatim — i.e. the same
   -- function but WITHOUT the "3b. ended -> chat summary message" branch and its declare locals
   -- (v_joined, v_names, v_secs, v_mins, v_dur, v_body) — then:
   --   revoke execute on function public.meeting_lifecycle() from anon, authenticated, public;
   -- The trigger meeting_lifecycle_aiu is not dropped/recreated by either direction.
*/
