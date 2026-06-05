// PAIRED — WebRTC huddle mesh on the ZZTEST project channel.
//
// owner1 (Engineering owner, project-channel member) starts a huddle as HOST via the
// start_huddle RPC; owner2 (Security owner, also a project-channel member since ZZTEST
// spans Security) JOINs via join_meeting (a huddle has require_lobby=false, so the join
// is admitted immediately — no lobby admission needed).
//
// There is NO meeting *route*: the live room (<MeetingRoom/>) is rendered by the global
// <MeetingController/> (mounted in app/(app)/layout.tsx) in response to window
// CustomEvents. So we navigate each page to an in-app screen (the project chat, which
// mounts the controller), then dispatch `orbit:join-meeting` for the meeting id. The
// LobbyModal's "Join now" path calls join_meeting; for an already-admitted participant
// (host, or a no-lobby huddle) onAdmitted() fires and the controller swaps in the room.
//
// Then we assert REAL P2P media over the Supabase Realtime mesh (useMeetingSignaling):
//   - both rooms render a remote <video.feed> with a live video track playing,
//   - the connection badge (.mr-conn) resolves to "Strong" (.ok) within ~25s,
//   - toggling the room mic/cam buttons flips their state (the .off class + track.enabled).
//
// Both contexts grant camera + microphone; run.mjs launches Chromium with FAKE_MEDIA_ARGS
// (synthetic A/V) because meta.fakeMedia is set.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { scaffold } from "../lib/scaffold.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "meeting_mesh", phase: 4, account: "owner1", fakeMedia: true };

// Mount a page on the project chat (which hosts <MeetingController/>) then dispatch the
// join event and wait for the live room (.mr) to render. We use the JOIN flow for both
// peers so we reuse the single huddle owner1 created — the host's join is idempotent and
// resolves to onAdmitted immediately. Returns when the room <video.feed> elements exist.
async function enterRoom(page, projectKey, meetingId, label) {
  await gotoApp(page, `/projects/${projectKey}/chat`);
  // The conversation pane composer is a reliable signal the (app) shell + controller mounted.
  await page.waitForSelector(".scr-conv .scr-composer textarea[data-composer]", { timeout: 25000 });

  // Dispatch the join event; the controller opens the lobby, whose "Join now" runs join_meeting.
  await page.evaluate((id) => {
    window.dispatchEvent(new CustomEvent("orbit:join-meeting", { detail: { meetingId: id } }));
  }, meetingId);

  // Lobby renders → click "Join now". For an already-admitted participant the room swaps in.
  const joinNow = page.locator(".ms-lobby button.btn-primary", { hasText: "Join now" });
  await joinNow.first().waitFor({ state: "visible", timeout: 15000 });
  await joinNow.first().click();

  // The live room overlay.
  await page.waitForSelector(".scr-mr [data-mr]", { timeout: 20000 });
  return label;
}

// Evaluate, in-page, whether ANY remote (non-local) <video.feed> is actually playing media:
// a bound srcObject with a live video track, readyState>=HAVE_CURRENT_DATA, and a real frame.
async function remoteFeedLive(page) {
  return page.evaluate(() => {
    const feeds = [...document.querySelectorAll(".scr-mr video.feed")];
    const remotes = feeds.filter((el) => !el.closest("[data-local]"));
    const live = remotes.find((el) => {
      const ms = el.srcObject;
      return (
        ms &&
        typeof ms.getVideoTracks === "function" &&
        ms.getVideoTracks().length > 0 &&
        ms.getVideoTracks().some((t) => t.readyState === "live") &&
        el.readyState >= 2 &&
        el.videoWidth > 0
      );
    });
    return {
      remoteCount: remotes.length,
      live: !!live,
      videoWidth: live ? live.videoWidth : 0,
    };
  });
}

// The connection badge text + whether it's in the good (.ok) state.
async function connState(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".scr-mr .mr-conn");
    return el ? { text: (el.textContent || "").trim(), ok: el.classList.contains("ok"), poor: el.classList.contains("poor") } : null;
  });
}

// A room control button by its label ("Mic"/"Muted" share the mic button; "Camera" the cam).
// Returns whether the button currently carries the .off class (muted / cam-off).
async function ctrlOff(page, which) {
  return page.evaluate((w) => {
    const btns = [...document.querySelectorAll(".scr-mr .mr-controls .mr-btn")];
    // Button order in MeetingRoom: [mic, cam, share, people]. Mic is index 0, cam index 1.
    const btn = w === "mic" ? btns[0] : btns[1];
    return btn ? btn.classList.contains("off") : null;
  }, which);
}

async function clickCtrl(page, which) {
  await page.evaluate((w) => {
    const btns = [...document.querySelectorAll(".scr-mr .mr-controls .mr-btn")];
    const btn = w === "mic" ? btns[0] : btns[1];
    btn?.click();
  }, which);
}

export default function run({ browser }) {
  return (async () => {
    const r = newResult(meta.name, meta.account, meta.phase);
    const bucket = newBucket();
    const s = scaffold();

    const ctxA = await contextFor(browser, "owner1", { permissions: ["camera", "microphone"] });
    const ctxB = await contextFor(browser, "owner2", { permissions: ["camera", "microphone"] });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    attachRecorders(pageA, bucket);
    attachRecorders(pageB, bucket);

    let meetingId = null;

    try {
      // --- Ground truth: the ZZTEST project channel conversation (auto-provisioned) ---
      const { data: chRows } = await service()
        .from("conversation")
        .select("id,kind,project_id")
        .eq("project_id", s.project.id)
        .eq("kind", "channel_project");
      const channel = chRows?.[0] ?? null;
      step(r, "project channel resolved", channel ? "pass" : "fail", `conv=${channel?.id ?? "none"}`);
      if (!channel) throw new Error("no project channel conversation for ZZTEST");

      // --- owner2 must be able to read the channel (proves they can join the huddle) ---
      const sbB = await asUser(byKey("owner2"));
      const { data: convB } = await sbB.from("conversation").select("id").eq("id", channel.id);
      backend(r, {
        query: `owner2 can read ZZTEST project channel ${channel.id} (RLS)`,
        mode: "user-scoped",
        expected: "owner2 (Security owner, ZZTEST spans Security) sees the channel",
        actual: `visible=${convB?.length ?? 0}`,
        pass: (convB?.length ?? 0) === 1,
      });

      // --- 1) owner1 starts the huddle via start_huddle RPC (becomes admitted host) ---
      const sbA = await asUser(byKey("owner1"));
      const { data: meeting, error: startErr } = await sbA.rpc("start_huddle", {
        p_conversation_id: channel.id,
      });
      meetingId = meeting?.id ?? null;
      if (meetingId) record("meeting", meetingId, { tag: `huddle on ${s.project.key} channel` });
      step(r, "owner1 start_huddle", meetingId ? "pass" : "fail", startErr?.message || `meeting=${meetingId}`);
      if (!meetingId) throw new Error(`start_huddle failed: ${startErr?.message}`);

      // Backend (ground truth): the meeting landed live, huddle, no lobby, with a room_name.
      const { data: mRow } = await service()
        .from("meeting")
        .select("id,kind,status,conversation_id,require_lobby,room_name,created_by")
        .eq("id", meetingId)
        .maybeSingle();
      backend(r, {
        query: `meeting ${meetingId} row (service)`,
        mode: "service-role",
        expected: "kind=huddle status=live require_lobby=false room_name set, on the project channel",
        actual: mRow
          ? `kind=${mRow.kind} status=${mRow.status} lobby=${mRow.require_lobby} conv=${mRow.conversation_id} room=${mRow.room_name ? "set" : "null"}`
          : "no row",
        pass:
          !!mRow &&
          mRow.kind === "huddle" &&
          mRow.status === "live" &&
          mRow.require_lobby === false &&
          mRow.conversation_id === channel.id &&
          !!mRow.room_name,
      });

      // Backend (ground truth): owner1 is the admitted host participant.
      const hostPid = byKey("owner1") && (await service().from("profile").select("id").eq("email", "owner1@silk.test").maybeSingle()).data?.id;
      const { data: hostPart } = await service()
        .from("meeting_participant")
        .select("role,invite_status,profile_id")
        .eq("meeting_id", meetingId)
        .eq("profile_id", hostPid ?? "");
      backend(r, {
        query: `owner1 is admitted host of meeting ${meetingId} (service)`,
        mode: "service-role",
        expected: "role=host invite_status=admitted",
        actual: hostPart?.[0] ? `role=${hostPart[0].role} status=${hostPart[0].invite_status}` : "no participant row",
        pass: hostPart?.[0]?.role === "host" && hostPart?.[0]?.invite_status === "admitted",
      });

      // --- 2) owner2 joins via join_meeting RPC (admitted immediately; no lobby) ---
      const { data: joinPart, error: joinErr } = await sbB.rpc("join_meeting", { p_meeting: meetingId });
      step(
        r,
        "owner2 join_meeting",
        joinPart?.invite_status === "admitted" ? "pass" : "fail",
        joinErr?.message || `invite_status=${joinPart?.invite_status}`,
      );
      backend(r, {
        query: `owner2 participant on meeting ${meetingId} after join_meeting (service)`,
        mode: "service-role",
        expected: "owner2 admitted (huddle has no lobby)",
        actual: joinPart ? `role=${joinPart.role} status=${joinPart.invite_status}` : "no row",
        pass: joinPart?.invite_status === "admitted" && joinPart?.role === "participant",
      });

      // --- 3) Drive BOTH pages into the live room overlay ---
      await enterRoom(pageA, s.project.key, meetingId, "owner1");
      step(r, "owner1 room overlay open", "pass", "data-mr present");
      await enterRoom(pageB, s.project.key, meetingId, "owner2");
      step(r, "owner2 room overlay open", "pass", "data-mr present");

      // --- Assert peer connectivity from BOTH pages (generous WebRTC timeout) ---
      let liveA = null;
      let liveB = null;
      try {
        liveA = await pollUntil(() => remoteFeedLive(pageA), (v) => v.live, {
          timeout: 30000,
          interval: 750,
          label: "owner1 sees live remote feed",
        });
      } catch (e) {
        liveA = await remoteFeedLive(pageA);
        step(r, "owner1 live remote feed", "fail", `${e?.message} last=${JSON.stringify(liveA)}`, await shot(pageA, "meeting_mesh_A_nofeed"));
      }
      if (liveA?.live) step(r, "owner1 live remote feed", "pass", `remotes=${liveA.remoteCount} w=${liveA.videoWidth}`);

      try {
        liveB = await pollUntil(() => remoteFeedLive(pageB), (v) => v.live, {
          timeout: 30000,
          interval: 750,
          label: "owner2 sees live remote feed",
        });
      } catch (e) {
        liveB = await remoteFeedLive(pageB);
        step(r, "owner2 live remote feed", "fail", `${e?.message} last=${JSON.stringify(liveB)}`, await shot(pageB, "meeting_mesh_B_nofeed"));
      }
      if (liveB?.live) step(r, "owner2 live remote feed", "pass", `remotes=${liveB.remoteCount} w=${liveB.videoWidth}`);

      // Connection badge resolves to Strong (.ok) on both within ~25s.
      let connA = null;
      let connB = null;
      try {
        connA = await pollUntil(() => connState(pageA), (v) => v && v.ok, { timeout: 25000, interval: 750, label: "owner1 Strong" });
      } catch {
        connA = await connState(pageA);
      }
      step(r, "owner1 connection Strong", connA?.ok ? "pass" : "fail", `badge=${connA?.text} ok=${connA?.ok}`);
      try {
        connB = await pollUntil(() => connState(pageB), (v) => v && v.ok, { timeout: 25000, interval: 750, label: "owner2 Strong" });
      } catch {
        connB = await connState(pageB);
      }
      step(r, "owner2 connection Strong", connB?.ok ? "pass" : "fail", `badge=${connB?.text} ok=${connB?.ok}`);

      // Screenshot both rooms with media flowing.
      r.evidence.screenshots.push(await shot(pageA, "meeting_mesh_room_owner1"));
      r.evidence.screenshots.push(await shot(pageB, "meeting_mesh_room_owner2"));

      // --- 4) Toggle mic + camera on owner1, assert the control state reflects ---
      const micBefore = await ctrlOff(pageA, "mic"); // expect false (mic on)
      await clickCtrl(pageA, "mic");
      const micAfter = await pollUntil(() => ctrlOff(pageA, "mic"), (v) => v === !micBefore, {
        timeout: 6000,
        interval: 200,
        label: "mic toggled",
      }).catch(() => ctrlOff(pageA, "mic"));
      step(
        r,
        "owner1 mic toggle flips state",
        micBefore === false && micAfter === true ? "pass" : "fail",
        `before(off)=${micBefore} after(off)=${micAfter}`,
      );
      // Verify the underlying local audio track actually disabled.
      const micTrackDisabled = await pageA.evaluate(() => {
        const v = document.querySelector(".scr-mr [data-local] video.feed");
        const ms = v && v.srcObject;
        const t = ms && ms.getAudioTracks && ms.getAudioTracks()[0];
        return t ? t.enabled : null;
      });
      step(
        r,
        "owner1 local audio track disabled after mute",
        micTrackDisabled === false ? "pass" : (micTrackDisabled === null ? "fail" : "fail"),
        `audioTrack.enabled=${micTrackDisabled}`,
      );

      const camBefore = await ctrlOff(pageA, "cam"); // expect false (cam on)
      await clickCtrl(pageA, "cam");
      const camAfter = await pollUntil(() => ctrlOff(pageA, "cam"), (v) => v === !camBefore, {
        timeout: 6000,
        interval: 200,
        label: "cam toggled",
      }).catch(() => ctrlOff(pageA, "cam"));
      step(
        r,
        "owner1 camera toggle flips state",
        camBefore === false && camAfter === true ? "pass" : "fail",
        `before(off)=${camBefore} after(off)=${camAfter}`,
      );

      // Final screenshot after toggles (owner1 muted + cam off).
      r.evidence.screenshots.push(await shot(pageA, "meeting_mesh_owner1_toggled"));

      // Leave cleanly so the meeting can end server-side (no lingering live state).
      await pageB.evaluate(() => {
        const btn = [...document.querySelectorAll(".scr-mr .mr-leave")][0];
        btn?.click();
      }).catch(() => {});
      await pageA.evaluate(() => {
        const btn = [...document.querySelectorAll(".scr-mr .mr-leave")][0];
        btn?.click();
      }).catch(() => {});
    } catch (e) {
      step(r, "unexpected error", "fail", e?.message, await shot(pageA, "meeting_mesh_error"));
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
    return finish(r, bucket);
  })();
}
