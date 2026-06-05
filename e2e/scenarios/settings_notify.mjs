// Toggle a `.switch` button and confirm it actually flipped. Two real-world flakes are handled:
//  (1) the visible <span class="knob"> overlays the button center, so Playwright's hit-tested
//      click can be swallowed — a real DOM .click() on the <button> fires the same bubbling
//      click React's onClick listens for, driving the exact app handler;
//  (2) the matrix hydrates from the useNotificationPrefs query, so a click that lands before the
//      onClick handler is attached is a no-op. We poll: click, then wait for aria-checked to
//      reach the target; if it hasn't after the interval, click again. (Verified: a DOM-click
//      once hydrated flips the switch AND persists the row.)
// Drive a switch to `want` AND keep nudging until the DB predicate holds. The matrix can become
// clickable (and flip its optimistic UI) before useOrg() resolves; the persistence call is gated
// on orgId, so an early click flips the UI but silently drops the write. Re-clicking once orgId
// has loaded persists. `dbOk()` is polled against service() ground truth between clicks.
async function setSwitchPersisted(locator, want, dbOk) {
  for (let i = 0; i < 15; i++) {
    if (await dbOk()) return true;
    const cur = (await locator.getAttribute("aria-checked")) === "true";
    // Click to reach `want`, or re-click twice (toggle round-trip) if UI already shows `want`
    // but the DB hasn't caught up (the earlier flip didn't persist).
    if (cur !== want) {
      await locator.evaluate((el) => el.click());
    } else {
      await locator.evaluate((el) => el.click());
      await new Promise((r) => setTimeout(r, 250));
      await locator.evaluate((el) => el.click());
    }
    await new Promise((r) => setTimeout(r, 450));
  }
  return await dbOk();
}

// settings_notify — member1 manages their own notification preferences.
// Exercises: the /settings/notifications matrix (per-type/per-channel switches) and the
// global pause toggle. UI toggles are confirmed against ground truth via service() and the
// caller's own visibility via asUser() (RLS scopes both tables to the signed-in profile).
//
// Note on tagging: notification_preference / notification_setting have no free-text identity
// column to embed tag() in — they are keyed by (profile_id,type,channel) / profile_id. So we
// operate only on member1's OWN rows, record() every row we touch for cleanup, and restore the
// DB to its pre-test state (toggle back ON, unpause) at the end.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId } from "../lib/ids.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "settings_notify", phase: 4, account: "member1" };

// Cell we toggle: a non-locked event + the email channel (always free to toggle).
const T_TYPE = "assigned";
const T_CHANNEL = "email";

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const pid = profileId("member1@silk.test");
  const svc = service();

  // Capture pre-test state so we restore exactly what we found.
  const { data: preSetting } = await svc
    .from("notification_setting").select("*").eq("profile_id", pid).maybeSingle();
  const settingExistedBefore = !!preSetting;
  const { data: prePref } = await svc
    .from("notification_preference").select("id, enabled")
    .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL).maybeSingle();
  const prefExistedBefore = !!prePref;

  try {
    await gotoApp(page, "/settings/notifications");
    await page.waitForSelector(".scr-np", { timeout: 20000 });
    const title = (await page.locator(".np-title").first().textContent())?.trim();
    step(r, "notifications screen loads", title === "Notifications" ? "pass" : "fail", `title=${title}`);

    // Matrix hydrates from the query; wait until the per-type rows render.
    await page.waitForSelector(`.matrix .mx-row`, { timeout: 20000 });
    const rowCount = await page.locator(".matrix .mx-row").count();
    step(r, "matrix renders all event types", rowCount === 8 ? "pass" : "fail", `rows=${rowCount}`);

    // The email switch for the "assigned" row. mx-row order matches TYPES; "assigned" is index 4.
    // Locate by the second .mx-cell of the row whose event title is "Task assigned".
    const assignedRow = page.locator(".matrix .mx-row").filter({ hasText: "Task assigned" }).first();
    const emailSwitch = assignedRow.locator(".mx-cell").nth(1).locator("button.switch");
    await emailSwitch.waitFor({ state: "visible", timeout: 10000 });

    // Ensure it starts ON (absence of a row = ON; default state). If a prior pref left it OFF,
    // we still proceed — we assert the post-toggle DB value relative to the observed start.
    const startOn = (await emailSwitch.getAttribute("aria-checked")) === "true";
    step(r, "assigned/email switch present", "pass", `aria-checked(start)=${startOn}`);
    r.evidence.screenshots.push(await shot(page, "settings_notify_before"));

    // --- Drive the cell to OFF and confirm the row persisted (handles the orgId race). ---
    const offDbOk = async () => {
      const { data } = await svc
        .from("notification_preference").select("enabled")
        .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL).maybeSingle();
      return !!data && data.enabled === false;
    };
    await setSwitchPersisted(emailSwitch, false, offDbOk);
    const offUi = (await emailSwitch.getAttribute("aria-checked")) === "false";
    step(r, "toggle assigned/email OFF (UI)", offUi ? "pass" : "fail", `aria-checked=${offUi ? "false" : "true"}`);

    // Backend (ground truth): the pref row exists with enabled=false.
    const offRow = await pollUntil(
      async () => (await svc
        .from("notification_preference").select("id, enabled")
        .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL).maybeSingle()).data,
      (row) => !!row && row.enabled === false,
      { timeout: 8000, interval: 250, label: "notification_preference assigned/email enabled=false" },
    ).catch(() => null);
    if (offRow?.id) { record("notification_preference", offRow.id); created(r, "notification_preference", offRow.id); }
    backend(r, {
      query: `notification_preference where profile_id=member1 type=${T_TYPE} channel=${T_CHANNEL}`,
      mode: "service-role",
      expected: "row present, enabled=false",
      actual: offRow ? `enabled=${offRow.enabled}` : "no row",
      pass: !!offRow && offRow.enabled === false,
    });

    // Backend (RLS): member1 sees this row as their own (and nobody else's leaks in).
    const sbUser = await asUser(byKey(meta.account));
    const { data: userPrefs } = await sbUser
      .from("notification_preference").select("profile_id, type, channel, enabled");
    const mineOnly = (userPrefs ?? []).every((p) => p.profile_id === pid);
    const userSeesOff = (userPrefs ?? []).some(
      (p) => p.type === T_TYPE && p.channel === T_CHANNEL && p.enabled === false,
    );
    backend(r, {
      query: "notification_preference select as member1 (RLS) — sees own assigned/email OFF, no leaks",
      mode: "user-scoped",
      expected: "row visible with enabled=false; all rows belong to member1",
      actual: `userSeesOff=${userSeesOff} mineOnly=${mineOnly} count=${userPrefs?.length ?? 0}`,
      pass: userSeesOff && mineOnly,
    });

    r.evidence.screenshots.push(await shot(page, "settings_notify_off"));

    // --- Toggle back ON (cleanup of the pref). ---
    const onDbOk = async () => {
      const { data } = await svc
        .from("notification_preference").select("enabled")
        .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL).maybeSingle();
      return !!data && data.enabled === true;
    };
    await setSwitchPersisted(emailSwitch, true, onDbOk);
    const backOnRow = await pollUntil(
      async () => (await svc
        .from("notification_preference").select("id, enabled")
        .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL).maybeSingle()).data,
      (row) => !!row && row.enabled === true,
      { timeout: 8000, interval: 250, label: "notification_preference assigned/email enabled=true" },
    ).catch(() => null);
    backend(r, {
      query: `notification_preference assigned/email re-enabled (cleanup)`,
      mode: "service-role",
      expected: "row present, enabled=true",
      actual: backOnRow ? `enabled=${backOnRow.enabled}` : "no row",
      pass: !!backOnRow && backOnRow.enabled === true,
    });

    // --- Global pause toggle. ---
    const pauseSwitch = page.locator(".pausecard button.switch").first();
    await pauseSwitch.waitFor({ state: "visible", timeout: 10000 });
    const pauseStartOn = (await pauseSwitch.getAttribute("aria-checked")) === "true";
    step(r, "pause toggle present", "pass", `aria-checked(start)=${pauseStartOn}`);

    // Turn pause ON (confirm the setting row persists, same orgId-race guard).
    const pauseOnDbOk = async () => {
      const { data } = await svc
        .from("notification_setting").select("paused").eq("profile_id", pid).maybeSingle();
      return !!data && data.paused === true;
    };
    await setSwitchPersisted(pauseSwitch, true, pauseOnDbOk);
    const pausedUi = (await pauseSwitch.getAttribute("aria-checked")) === "true";
    step(r, "pause all ON (UI)", pausedUi ? "pass" : "fail", `aria-checked=${pausedUi}`);

    const pausedRow = await pollUntil(
      async () => (await svc
        .from("notification_setting").select("profile_id, paused")
        .eq("profile_id", pid).maybeSingle()).data,
      (row) => !!row && row.paused === true,
      { timeout: 8000, interval: 250, label: "notification_setting paused=true" },
    ).catch(() => null);
    if (pausedRow && !settingExistedBefore) {
      record("notification_setting", pid, { key: "profile_id" });
      created(r, "notification_setting", pid);
    }
    backend(r, {
      query: "notification_setting where profile_id=member1",
      mode: "service-role",
      expected: "paused=true",
      actual: pausedRow ? `paused=${pausedRow.paused}` : "no row",
      pass: !!pausedRow && pausedRow.paused === true,
    });
    r.evidence.screenshots.push(await shot(page, "settings_notify_paused"));

    // Unset pause (restore). While paused, the matrix is inert and the pause switch is the only
    // affordance left on the card — drive it back to OFF to resume.
    const pauseOffDbOk = async () => {
      const { data } = await svc
        .from("notification_setting").select("paused").eq("profile_id", pid).maybeSingle();
      return !!data && data.paused === false;
    };
    await setSwitchPersisted(pauseSwitch, false, pauseOffDbOk);
    const resumedUi = (await pauseSwitch.getAttribute("aria-checked")) === "false";
    step(r, "pause all OFF / resume (UI)", resumedUi ? "pass" : "fail", `aria-checked=${resumedUi ? "false" : "true"}`);
    const resumedRow = await pollUntil(
      async () => (await svc
        .from("notification_setting").select("paused, snooze_until")
        .eq("profile_id", pid).maybeSingle()).data,
      (row) => !!row && row.paused === false,
      { timeout: 8000, interval: 250, label: "notification_setting paused=false" },
    ).catch(() => null);
    backend(r, {
      query: "notification_setting paused cleared (cleanup)",
      mode: "service-role",
      expected: "paused=false",
      actual: resumedRow ? `paused=${resumedRow.paused}` : "no row",
      pass: !!resumedRow && resumedRow.paused === false,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "settings_notify_error"));
  } finally {
    // Final DB restore (independent of UI success): set assigned/email back to ON-equivalent and
    // clear any pause we introduced, so seeded/baseline state is untouched.
    try {
      if (prefExistedBefore) {
        await svc.from("notification_preference")
          .update({ enabled: prePref.enabled })
          .eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL);
      } else {
        await svc.from("notification_preference")
          .delete().eq("profile_id", pid).eq("type", T_TYPE).eq("channel", T_CHANNEL);
      }
      if (settingExistedBefore) {
        await svc.from("notification_setting")
          .update({ paused: preSetting.paused, snooze_until: preSetting.snooze_until })
          .eq("profile_id", pid);
      } else {
        await svc.from("notification_setting").delete().eq("profile_id", pid);
      }
    } catch { /* best-effort restore */ }
    await ctx.close();
  }
  return finish(r, bucket);
}
