// Scenario runner: `node e2e/run.mjs <scenarioName>`.
// Loads e2e/scenarios/<name>.mjs (or paired/<name>.mjs), launches one browser, runs default export.
import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { FAKE_MEDIA_ARGS } from "./lib/auth.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const name = process.argv[2];
if (!name) { console.error("usage: node e2e/run.mjs <scenarioName>"); process.exit(2); }

let modPath = path.join(__dirname, "scenarios", name + ".mjs");
if (!fs.existsSync(modPath)) modPath = path.join(__dirname, "paired", name + ".mjs");
if (!fs.existsSync(modPath)) { console.error("scenario not found:", name); process.exit(2); }

const mod = await import(modPath);
const meta = mod.meta || {};
const browser = await chromium.launch({ headless: process.env.HEADED ? false : true, args: meta.fakeMedia ? FAKE_MEDIA_ARGS : [] });

let result;
try {
  result = await mod.default({ browser });
} catch (e) {
  console.error("SCENARIO THREW:", e?.stack || e?.message || e);
} finally {
  await browser.close();
}
process.exit(result && result.status === "pass" ? 0 : 1);
