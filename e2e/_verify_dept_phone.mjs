// One-off verification for the Departments phone-column + quick-DM feature.
// Logs in as dana (Northwind admin), opens /departments, selects IT, and asserts:
//  - the members table has a Phone column with seeded numbers,
//  - inline phone edit persists across a reload (edited then restored),
//  - each member has a Message button that opens a 1:1 DM (/messages/<id>).
// Not part of the scenario suite (leading underscore); safe to delete afterward.
import { chromium } from "@playwright/test";
import { loginAndSave, contextFor, hasState } from "./lib/auth.mjs";
import { gotoApp } from "./lib/ui.mjs";
import { byKey } from "./fixtures/accounts.mjs";

const KEY = "dana";
const log = (...a) => console.log(...a);
const ok = (c, m) => { if (!c) throw new Error("ASSERT FAILED: " + m); log("  ✓ " + m); };

async function selectIT(page) {
  await page.waitForSelector(".dadmin .dl-rows .drow", { timeout: 20000 });
  await page.locator(".drow", { has: page.locator(".body .nm", { hasText: /^IT$/ }) }).first().click();
  await page.waitForSelector(".dadmin-detail .mtable .mt-row", { timeout: 15000 });
}

const results = [];
async function main() {
  if (!hasState(KEY)) {
    log(`Logging in as ${KEY}…`);
    const r = await loginAndSave(byKey(KEY));
    log("  login:", JSON.stringify(r));
  }
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await contextFor(browser, KEY);
    const page = await ctx.newPage();

    // ---- open Departments → IT ----
    await gotoApp(page, "/departments");
    await selectIT(page);
    log("Opened /departments and selected IT");

    // ---- header has a Phone column ----
    const headers = await page.locator(".dadmin-detail .mt-head span").allInnerTexts();
    log("  header columns:", JSON.stringify(headers.map((h) => h.trim()).filter(Boolean)));
    ok(headers.some((h) => /phone/i.test(h)), "members table header includes 'Phone'");

    // ---- phone cells render with seeded values (admin → editable inputs) ----
    const phoneInputs = page.locator(".dadmin-detail .mt-phone input.ph-input");
    const nInputs = await phoneInputs.count();
    ok(nInputs >= 3, `phone inputs present for IT members (found ${nInputs})`);
    const vals = [];
    for (let i = 0; i < nInputs; i++) vals.push(await phoneInputs.nth(i).inputValue());
    log("  phone values:", JSON.stringify(vals));
    ok(vals.some((v) => /\(555\) 201-00\d\d/.test(v)), "at least one seeded phone number is shown");

    // ---- Message button present for each member ----
    const msgBtns = page.locator(".dadmin-detail .mt-acts .mt-msg");
    const nMsg = await msgBtns.count();
    ok(nMsg >= 3, `Message buttons present (found ${nMsg})`);

    await page.screenshot({ path: "/tmp/silk_dept_phone.png", fullPage: false });
    log("  saved screenshot → /tmp/silk_dept_phone.png");
    results.push("phone column + message buttons render");

    // ---- inline edit persists (edit Amir → reload → assert → restore) ----
    const amirRow = page.locator(".mt-row", { has: page.locator(".mt-who .nm", { hasText: "Amir Osei" }) });
    const amirInput = amirRow.locator(".ph-input");
    const orig = await amirInput.inputValue();
    const test = "+1 (555) 201-9999";
    log(`  Amir original phone = "${orig}", editing to "${test}"…`);
    await amirInput.fill(test);
    await amirInput.press("Enter"); // commits via onBlur
    await page.waitForTimeout(1500); // let the mutation round-trip

    await gotoApp(page, "/departments");
    await selectIT(page);
    const after = await page.locator(".mt-row", { has: page.locator(".mt-who .nm", { hasText: "Amir Osei" }) }).locator(".ph-input").inputValue();
    log(`  after reload, Amir phone = "${after}"`);
    ok(after === test, `inline phone edit persisted across reload ("${after}")`);
    results.push("inline phone edit persists");

    // restore original
    const amirInput2 = page.locator(".mt-row", { has: page.locator(".mt-who .nm", { hasText: "Amir Osei" }) }).locator(".ph-input");
    await amirInput2.fill(orig);
    await amirInput2.press("Enter");
    await page.waitForTimeout(1200);
    log(`  restored Amir phone → "${orig}"`);

    // ---- Message → opens a 1:1 DM ----
    await selectIT(page); // ensure roster present
    const firstMsg = page.locator(".dadmin-detail .mt-acts .mt-msg").first();
    await Promise.all([
      page.waitForURL(/\/messages\/[0-9a-f-]{16,}/i, { timeout: 20000 }),
      firstMsg.click(),
    ]);
    const dmUrl = page.url();
    log("  navigated to:", dmUrl);
    ok(/\/messages\/[0-9a-f-]{16,}/i.test(dmUrl), "Message button opened a DM conversation (/messages/<id>)");
    await page.screenshot({ path: "/tmp/silk_dept_dm.png", fullPage: false });
    results.push("message button opens 1:1 DM");

    log("\nALL CHECKS PASSED:");
    results.forEach((r) => log("  • " + r));
  } finally {
    await browser.close();
  }
}

main().then(
  () => { log("\nVERIFY_RESULT=PASS"); process.exit(0); },
  (e) => { console.error("\nVERIFY_RESULT=FAIL\n" + (e?.stack || e)); process.exit(1); },
);
