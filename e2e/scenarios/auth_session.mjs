// Auth + session scenario — exercises the REAL login flow itself, so it uses raw
// browser.newContext() (NOT contextFor, which would inject a cached session).
// Covers: (1) logged-out redirect to /login, (2) real form login → sidebar renders,
// (3) sign-out via .user-menu → back to /login, (4) deep-link while logged out → /login.
// Backend: none required (this IS the auth flow); steps + screenshots are the evidence.
import { newResult, step, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "auth_session", phase: 0, account: "(none/fresh)" };

const isLogin = (u) => new URL(u).pathname.startsWith("/login");

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();

  // --- Step 1: unauthenticated → app root redirects to /login ---
  const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page1 = await ctx1.newPage();
  attachRecorders(page1, bucket);
  try {
    await gotoApp(page1, "/");
    let redirected = true;
    try {
      await page1.waitForURL(isLogin, { timeout: 15000 });
    } catch {
      redirected = false;
    }
    step(
      r,
      "logged-out '/' redirects to /login",
      redirected ? "pass" : "fail",
      `url=${page1.url()}`,
      await shot(page1, "auth_redirect_root")
    );
    // The login form must actually render (proves we landed on the real page).
    const emailVisible = await page1
      .waitForSelector("input[type=email]", { state: "visible", timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    step(r, "login form renders", emailVisible ? "pass" : "fail", `emailInput=${emailVisible}`);

    // --- Step 2: log in via the real form as admin1 ---
    const acct = byKey("admin1");
    let loggedIn = false;
    let lastErr;
    // Mirror loginAndSave's hydration-race retry: an early click can do a native GET to /login?.
    for (let attempt = 1; attempt <= 4 && !loggedIn; attempt++) {
      try {
        if (!isLogin(page1.url())) {
          await page1.goto((await import("../lib/env.mjs")).BASE_URL + "/login", { waitUntil: "domcontentloaded" });
        }
        await page1.waitForSelector("input[type=email]", { state: "visible", timeout: 12000 });
        await page1.waitForTimeout(900 + attempt * 300); // let React wire onSubmit/preventDefault
        await page1.fill("input[type=email]", acct.email);
        await page1.fill("input[type=password]", acct.password);
        await page1.click('button[type=submit]');
        await page1.waitForURL((u) => !isLogin(u), { timeout: 12000 });
        loggedIn = true;
      } catch (e) {
        lastErr = e;
        // A genuine credential error would surface in the form — bail instead of retrying.
        const credErr = await page1
          .locator(".login-form")
          .locator("div")
          .filter({ hasText: /invalid|incorrect|credential/i })
          .first()
          .textContent()
          .catch(() => null);
        if (credErr) {
          lastErr = new Error(`credential error: ${credErr}`);
          break;
        }
      }
    }
    step(
      r,
      "login redirects away from /login",
      loggedIn ? "pass" : "fail",
      loggedIn ? `url=${page1.url()}` : `err=${lastErr?.message}`,
      await shot(page1, "auth_after_login")
    );

    // Landing should be app root (admin1 org is already set up → "/", not "/setup").
    step(
      r,
      "logged-in lands on app root",
      loggedIn && new URL(page1.url()).pathname === "/" ? "pass" : "fail",
      `url=${page1.url()}`
    );

    // Sidebar renders → authenticated shell mounted.
    const sidebarVisible = await page1
      .waitForSelector(".sidebar", { state: "visible", timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    step(r, "sidebar renders after login", sidebarVisible ? "pass" : "fail", `sidebar=${sidebarVisible}`,
      sidebarVisible ? undefined : await shot(page1, "auth_no_sidebar"));

    // The user-menu (sign-out trigger) must be present.
    const userMenuVisible = await page1
      .waitForSelector(".sidebar .user-menu", { state: "visible", timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    step(r, "sidebar user-menu present", userMenuVisible ? "pass" : "fail", `userMenu=${userMenuVisible}`);

    // --- Step 3: sign out via .user-menu → back to /login ---
    let signedOut = false;
    if (userMenuVisible) {
      await page1.locator(".sidebar .user-menu").first().click();
      signedOut = await page1
        .waitForURL(isLogin, { timeout: 15000 })
        .then(() => true)
        .catch(() => false);
    }
    step(
      r,
      "sign out redirects to /login",
      signedOut ? "pass" : "fail",
      `url=${page1.url()}`,
      await shot(page1, "auth_after_signout")
    );

    // After sign-out the login form should be back (session truly cleared).
    const backOnLoginForm = await page1
      .waitForSelector("input[type=email]", { state: "visible", timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    step(r, "login form visible after sign out", backOnLoginForm ? "pass" : "fail", `emailInput=${backOnLoginForm}`);
  } catch (e) {
    step(r, "unexpected error (ctx1)", "fail", e?.message, await shot(page1, "auth_ctx1_error"));
  } finally {
    await ctx1.close();
  }

  // --- Step 4: NEGATIVE — fresh logged-out context deep-links to a protected route ---
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  attachRecorders(page2, bucket);
  try {
    await gotoApp(page2, "/handoffs");
    let bounced = true;
    try {
      await page2.waitForURL(isLogin, { timeout: 15000 });
    } catch {
      bounced = false;
    }
    step(
      r,
      "logged-out '/handoffs' redirects to /login",
      bounced ? "pass" : "fail",
      `url=${page2.url()}`,
      await shot(page2, "auth_deeplink_handoffs")
    );

    // Negative confirmation: no authenticated shell leaked through (sidebar absent).
    const noSidebar = (await page2.locator(".sidebar").count()) === 0;
    step(r, "no sidebar leaked on protected deep-link", noSidebar ? "pass" : "fail", `sidebarCount=${noSidebar ? 0 : "≥1"}`);
  } catch (e) {
    step(r, "unexpected error (ctx2)", "fail", e?.message, await shot(page2, "auth_ctx2_error"));
  } finally {
    await ctx2.close();
  }

  return finish(r, bucket);
}
