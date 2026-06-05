import { chromium } from "@playwright/test";
import path from "path";
import fs from "fs";
import { BASE_URL } from "./env.mjs";
import { AUTH_DIR, ensureDir } from "./paths.mjs";

export function statePath(key) { return path.join(AUTH_DIR, key + ".json"); }
export function hasState(key) { return fs.existsSync(statePath(key)); }

// Chromium launch args that make getUserMedia/getDisplayMedia work headless with synthetic A/V.
export const FAKE_MEDIA_ARGS = [
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-stream",
  "--autoplay-policy=no-user-gesture-required",
];

export async function launch(opts = {}) {
  return chromium.launch({ args: opts.fakeMedia ? FAKE_MEDIA_ARGS : [], headless: opts.headless !== false });
}

// Drive the real /login form and persist the authenticated session (cookies) to .auth/<key>.json.
// Retries to absorb the dev-server hydration race: if the submit button is clicked before React
// attaches preventDefault, the form does a native GET (→ /login?) and we re-attempt.
export async function loginAndSave(account) {
  ensureDir(AUTH_DIR);
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    let lastErr;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        await page.goto(BASE_URL + "/login", { waitUntil: "domcontentloaded" });
        await page.waitForSelector('input[type=email]', { state: "visible", timeout: 15000 });
        await page.waitForTimeout(900 + attempt * 300); // let hydration finish so onSubmit/preventDefault is wired
        await page.fill('input[type=email]', account.email);
        await page.fill('input[type=password]', account.password);
        await page.click('button[type=submit]');
        await page.waitForURL((u) => !new URL(u).pathname.startsWith("/login"), { timeout: 12000 });
        await page.waitForTimeout(500); // let the auth cookie persist
        await ctx.storageState({ path: statePath(account.key) });
        return { key: account.key, ok: true, url: page.url(), attempts: attempt };
      } catch (e) {
        lastErr = e;
        const err = await page.locator(".login-form").locator("div").filter({ hasText: /invalid|incorrect|credential/i }).first().textContent().catch(() => null);
        if (err) throw new Error(`auth error for ${account.key}: ${err}`); // real credential error — don't retry
      }
    }
    throw lastErr;
  } finally {
    await browser.close();
  }
}

// Open an already-authenticated context for an account (reuses saved storageState).
export async function contextFor(browser, key, opts = {}) {
  if (!hasState(key)) throw new Error(`No saved session for "${key}" — run global-setup first.`);
  return browser.newContext({
    storageState: statePath(key),
    permissions: opts.permissions || [],
    viewport: opts.viewport || { width: 1440, height: 900 },
  });
}
