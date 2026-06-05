// Ad-hoc verification for the new /calendar feature. Loads the screen as a real user,
// exercises Month/Week/Day + quick-create, light + dark, and reports console errors.
import { chromium } from "@playwright/test";
import { BASE_URL } from "./lib/env.mjs";
import { contextFor, loginAndSave, hasState } from "./lib/auth.mjs";
import { ACCOUNTS } from "./fixtures/accounts.mjs";

const KEY = process.env.VK || "owner1";
const OUT = "/tmp/silk-cal-shots";
import fs from "fs";
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
function shot(page, name) {
  return page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

const browser = await chromium.launch({ headless: true });
try {
  if (!hasState(KEY)) {
    const acct = ACCOUNTS.find((a) => a.key === KEY);
    await loginAndSave(acct);
  }
  let ctx = await contextFor(browser, KEY, { viewport: { width: 1440, height: 900 } });
  let page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));

  await page.goto(BASE_URL + "/calendar", { waitUntil: "domcontentloaded" });
  // re-login if the saved session expired
  if (new URL(page.url()).pathname.startsWith("/login")) {
    const acct = ACCOUNTS.find((a) => a.key === KEY);
    await loginAndSave(acct);
    await ctx.close();
    ctx = await contextFor(browser, KEY, { viewport: { width: 1440, height: 900 } });
    page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
    await page.goto(BASE_URL + "/calendar", { waitUntil: "domcontentloaded" });
  }

  await page.waitForSelector(".scr-cal-bar", { timeout: 20000 });
  await page.waitForTimeout(1500); // data load

  // WEEK (default)
  await shot(page, "1-week-light");
  const weekCols = await page.locator(".cal-col").count();
  const evCount = await page.locator(".cal-ev, .cal-ad-due").count();

  // MONTH
  await page.locator(".seg button", { hasText: "Month" }).click();
  await page.waitForSelector(".scr-cal-month", { timeout: 5000 });
  await page.waitForTimeout(500);
  await shot(page, "2-month-light");
  const monthCells = await page.locator(".cal-cell").count();
  const monthPills = await page.locator(".cal-pill, .cal-due").count();

  // DAY
  await page.locator(".seg button", { hasText: "Day" }).click();
  await page.waitForTimeout(500);
  await shot(page, "3-day-light");

  // QUICK-CREATE via New
  await page.locator(".btn-primary", { hasText: "New" }).first().click();
  await page.waitForSelector(".scr-cal-create", { timeout: 5000 });
  await page.waitForTimeout(300);
  await shot(page, "4-quickcreate");
  const segTabs = await page.locator(".scr-cal-create .seg button").count();
  // switch to reminder tab
  await page.locator(".scr-cal-create .seg button", { hasText: "Reminder" }).click();
  await page.waitForTimeout(200);
  const hasReminderBody = await page.locator(".cc-body.reminder").count();
  // close popover
  await page.locator(".cal-pop-scrim").click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.waitForTimeout(200);

  // DARK — back to week
  await page.locator(".seg button", { hasText: "Week" }).click();
  await page.waitForTimeout(300);
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(300);
  await shot(page, "5-week-dark");

  console.log(JSON.stringify({
    ok: true,
    url: page.url(),
    weekCols, evCount, monthCells, monthPills, segTabs, hasReminderBody,
    errors,
  }, null, 2));
  await ctx.close();
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: String(e), errors }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
