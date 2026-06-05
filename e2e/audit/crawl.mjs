// UI/UX audit crawler — NON-MUTATING.
// For each (persona, route): full-page baseline screenshot, then click every top-level affordance
// that merely OPENS UI (tabs, menus, dropdowns, pickers, palette), screenshotting each opened state,
// while recording console errors + HTTP>=400 from Supabase. Guarded controls (submit/send/create/
// delete/approve/sign-out/start-huddle/etc.) are listed + screenshot in place but NEVER activated.
//
// Run: node e2e/audit/crawl.mjs            (all personas)
//      node e2e/audit/crawl.mjs admin1     (one persona)
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { chromium } from "@playwright/test";
import { contextFor, loginAndSave } from "../lib/auth.mjs";
import { byKey } from "../fixtures/accounts.mjs";
import { BASE_URL } from "../lib/env.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });

// ---- concrete dynamic params (resolved via discover.mjs) ----
const TOOLX = "TOOLX", WEB = "WEB";
const PD_TOOLX_FINANCE = "00000000-0000-4000-a000-00000000e001";
const PD_WEB_ENG = "00000000-0000-4000-a000-00000000e042";
const DEPT_ENG = "00000000-0000-4000-a000-00000000d001";
const CONVO_CHANNEL = "53ae58cd-26a6-40c9-96da-9dab4e5adff0";
const CONVO_DM_MEMBER1 = "d4b173da-d68f-4547-990d-0d4f4469891d";

// route lists per persona. {p: urlpath, g: group, note}
const ROUTES = {
  anon: [
    { p: "/login", g: "auth" },
    { p: "/reset-password", g: "auth" },
  ],
  admin1: [
    { p: "/", g: "portfolio" },
    { p: "/design-system", g: "design-system" },
    { p: "/projects/new", g: "project-create" },
    { p: "/departments", g: "departments" },
    { p: "/handoffs", g: "handoffs" },
    { p: "/messages", g: "messages" },
    { p: `/messages/${CONVO_CHANNEL}`, g: "messages" },
    { p: "/notifications", g: "notifications" },
    { p: "/my-work", g: "my-work" },
    { p: "/roles", g: "roles" },
    { p: "/users", g: "users" },
    { p: "/settings", g: "settings" },
    { p: "/settings/notifications", g: "settings" },
    { p: `/projects/${TOOLX}`, g: "project-overview" },
    { p: `/projects/${TOOLX}/board/${PD_TOOLX_FINANCE}`, g: "board" },
    { p: `/projects/${TOOLX}/chat`, g: "project-chat" },
    { p: `/projects/${TOOLX}/files`, g: "project-files" },
    { p: `/projects/${TOOLX}/activity`, g: "project-activity" },
    { p: `/departments/${DEPT_ENG}/manage`, g: "dept-manage" },
    { p: `/departments/${DEPT_ENG}/tasks`, g: "dept-tasks" },
    { p: `/departments/${DEPT_ENG}/team`, g: "dept-team" },
    { p: `/tasks/TOOLX-12`, g: "task-detail" },
  ],
  owner1: [
    { p: "/", g: "portfolio" },
    { p: "/my-work", g: "my-work" },
    { p: `/projects/${WEB}`, g: "project-overview" },
    { p: `/projects/${WEB}/board/${PD_WEB_ENG}`, g: "board", resolveTask: true },
    { p: `/projects/${WEB}/chat`, g: "project-chat" },
    { p: `/projects/${WEB}/files`, g: "project-files" },
    { p: "/handoffs", g: "handoffs" },
    { p: `/departments/${DEPT_ENG}/manage`, g: "dept-manage" },
  ],
  member1: [
    { p: "/", g: "portfolio" },
    { p: "/my-work", g: "my-work" },
    { p: `/projects/${WEB}/board/${PD_WEB_ENG}`, g: "board" },
    { p: `/projects/${WEB}`, g: "project-overview" },
    { p: "/messages", g: "messages" },
    { p: `/messages/${CONVO_DM_MEMBER1}`, g: "messages" },
    { p: "/notifications", g: "notifications" },
  ],
};

// ---- guard classification: do NOT activate these ----
const GUARD_RE = /(sign\s?out|log\s?out|logout|delete|remove|trash|discard|reject|approve|resolve|leave|start\s?huddle|huddle|join|call|hang\s?up|end\s?call|mute|deafen|admit|kick|upload|invite|\bsend\b|\bpost\b|\bsubmit\b|\bsave\b|\bcreate\b|publish|merge|deactivate|disable|enable|archive|mark\s?all|reset|confirm|^add$|^new$)/i;

function isGuardedDesc(d) {
  if (d.type === "submit") return true;
  const hay = `${d.text} ${d.title} ${d.aria}`.trim();
  return GUARD_RE.test(hay);
}

const slug = (s) => s.replace(/[^a-z0-9._-]+/gi, "_").replace(/^_+|_+$/g, "") || "root";

function attachAuditRecorders(page, bucket) {
  page.on("console", (m) => { if (m.type() === "error") bucket.consoleErrors.push(m.text().slice(0, 500)); });
  page.on("pageerror", (e) => bucket.pageErrors.push(String(e?.message || e).slice(0, 500)));
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (/\/rest\/v1|\/rpc\/|\/storage\/v1|\/auth\/v1|\/realtime\//.test(u))
      bucket.failedResponses.push(`FAILREQ ${r.method()} ${u.split("?")[0]} :: ${r.failure()?.errorText}`);
  });
  page.on("response", async (r) => {
    try {
      const u = r.url(); const s = r.status();
      if (s >= 400 && /\/rest\/v1|\/rpc\/|\/storage\/v1|\/auth\/v1/.test(u)) {
        let body = ""; try { body = (await r.text()).slice(0, 300); } catch {}
        bucket.failedResponses.push(`HTTP ${s} ${r.request().method()} ${u.split("?")[0]} :: ${body}`);
      }
    } catch {}
  });
}

// describe all candidate interactive controls currently in the DOM (top-level affordances).
async function describeControls(page) {
  return page.$$eval(
    "button, [role=button], [role=tab], .ptab, .av-trigger, [aria-haspopup], a.side-link, .add, [title]",
    (els) => {
      const seen = new Set();
      const out = [];
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const visible = r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none";
        const text = (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60);
        const title = el.getAttribute("title") || "";
        const aria = el.getAttribute("aria-label") || "";
        const cls = el.getAttribute("class") || "";
        const tag = el.tagName.toLowerCase();
        const type = el.getAttribute("type") || "";
        const href = el.getAttribute("href") || "";
        const sig = `${tag}|${type}|${text}|${title}|${aria}|${cls}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        out.push({ tag, type, text, title, aria, cls, href, visible });
      }
      return out;
    }
  );
}

const OVERLAY_SEL = "[role=menu], [role=dialog], [role=listbox], .amenu, .modal, .overlay, .popover, .sheet, .drawer, .menu, .cmdk, .palette, .dropdown, .slideover, .slide-over, .panel";

async function crawlRoute(ctx, persona, route, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const bucket = { consoleErrors: [], pageErrors: [], failedResponses: [] };
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss().catch(() => {})); // never accept native confirm/prompt
  attachAuditRecorders(page, bucket);
  const report = { persona, route: route.p, group: route.g, url: BASE_URL + route.p, landedUrl: null, baseline: null, controls: [], clicks: [], bucket, error: null };

  try {
    await page.goto(BASE_URL + route.p, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(1100);
    report.landedUrl = page.url().replace(BASE_URL, "");

    // optional: resolve a real task key from the board's first card, for downstream task-detail.
    if (route.resolveTask) {
      const k = await page.locator(".tcard[data-key]").first().getAttribute("data-key").catch(() => null);
      if (k) report.firstTaskKey = k;
    }

    report.baseline = path.join(dir, "baseline.png");
    await page.screenshot({ path: report.baseline, fullPage: true }).catch(() => {});

    const controls = await describeControls(page);
    report.controls = controls.map((c) => ({ ...c, guarded: isGuardedDesc(c) }));

    // click each SAFE, visible control once. Re-goto baseline before each to guarantee fresh DOM.
    const safe = report.controls.filter((c) => c.visible && !c.guarded && !(c.tag === "a" && /\/login|\/logout/.test(c.href)));
    const CAP = 32;
    const list = safe.slice(0, CAP);
    for (let i = 0; i < list.length; i++) {
      const target = list[i];
      const rec = { idx: i, text: target.text, title: target.title, cls: target.cls.slice(0, 60), opened: false, navigated: null, shot: null, err: null };
      try {
        await page.goto(BASE_URL + route.p, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(700);
        // re-locate the i-th matching control deterministically
        const handles = await page.$$("button, [role=button], [role=tab], .ptab, .av-trigger, [aria-haspopup], a.side-link, .add, [title]");
        // rebuild same dedup order to map index → handle
        const mapped = [];
        const seen = new Set();
        for (const h of handles) {
          const meta = await h.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return {
              text: (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60),
              title: el.getAttribute("title") || "", aria: el.getAttribute("aria-label") || "",
              cls: el.getAttribute("class") || "", tag: el.tagName.toLowerCase(), type: el.getAttribute("type") || "",
              href: el.getAttribute("href") || "",
              visible: r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none",
            };
          });
          const sig = `${meta.tag}|${meta.type}|${meta.text}|${meta.title}|${meta.aria}|${meta.cls}`;
          if (seen.has(sig)) continue;
          seen.add(sig);
          meta.guarded = isGuardedDesc(meta);
          if (meta.visible && !meta.guarded && !(meta.tag === "a" && /\/login|\/logout/.test(meta.href))) mapped.push(h);
        }
        const h = mapped[i];
        if (!h) { rec.err = "control not found on reload"; report.clicks.push(rec); continue; }
        await h.scrollIntoViewIfNeeded().catch(() => {});
        await h.click({ timeout: 4000 });
        await page.waitForTimeout(550);
        const newUrl = page.url().replace(BASE_URL, "");
        if (newUrl !== report.landedUrl && newUrl !== route.p) {
          rec.navigated = newUrl;
        }
        const overlay = await page.locator(OVERLAY_SEL).filter({ has: page.locator(":scope") }).count().catch(() => 0);
        const overlayVisible = overlay > 0 ? await page.locator(OVERLAY_SEL).first().isVisible().catch(() => false) : false;
        if (overlayVisible || rec.navigated) {
          rec.opened = !!overlayVisible;
          rec.shot = path.join(dir, `click-${String(i).padStart(2, "0")}-${slug(target.text || target.title || target.cls).slice(0, 24)}.png`);
          await page.screenshot({ path: rec.shot, fullPage: false }).catch(() => {});
        }
        await page.keyboard.press("Escape").catch(() => {});
      } catch (e) {
        rec.err = String(e?.message || e).slice(0, 160);
      }
      report.clicks.push(rec);
    }
  } catch (e) {
    report.error = String(e?.message || e).slice(0, 300);
    try { report.baseline = report.baseline || path.join(dir, "baseline.png"); await page.screenshot({ path: report.baseline, fullPage: true }).catch(() => {}); } catch {}
  } finally {
    await page.close().catch(() => {});
  }
  fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify(report, null, 2));
  return report;
}

async function pool(items, n, fn) {
  const out = []; let idx = 0;
  const workers = Array.from({ length: n }, async () => {
    while (idx < items.length) { const i = idx++; out[i] = await fn(items[i], i); }
  });
  await Promise.all(workers);
  return out;
}

async function main() {
  const only = process.argv[2];
  const personas = only ? [only] : ["anon", "admin1", "owner1", "member1"];

  // refresh logins for authenticated personas (fresh storageState).
  for (const p of personas) {
    if (p === "anon") continue;
    process.stdout.write(`login ${p}... `);
    const r = await loginAndSave(byKey(p));
    console.log(r.ok ? `ok (${r.attempts} try)` : `FAIL`);
  }

  const browser = await chromium.launch({ headless: true });
  const manifest = { generatedFrom: BASE_URL, personas: {}, routes: [] };

  for (const persona of personas) {
    const ctx = persona === "anon"
      ? await browser.newContext({ viewport: { width: 1440, height: 900 } })
      : await contextFor(browser, persona, { viewport: { width: 1440, height: 900 } });
    const routes = ROUTES[persona] || [];
    const tasks = routes.map((route) => ({ persona, route }));
    const reports = await pool(tasks, 3, async ({ persona, route }) => {
      const dir = path.join(OUT, persona, slug(route.p));
      const rep = await crawlRoute(ctx, persona, route, dir);
      const errN = rep.bucket.consoleErrors.length + rep.bucket.pageErrors.length + rep.bucket.failedResponses.length;
      console.log(`  [${persona}] ${route.p.padEnd(48)} ctrls=${String(rep.controls.length).padStart(2)} clicks=${String(rep.clicks.length).padStart(2)} errs=${errN}${rep.error ? " ROUTE-ERR" : ""}`);
      return rep;
    });
    await ctx.close();
    manifest.personas[persona] = reports.map((r) => ({
      route: r.route, group: r.group, dir: path.relative(OUT, path.join(OUT, persona, slug(r.route))),
      controls: r.controls.length, safeClicks: r.clicks.length,
      errs: r.bucket.consoleErrors.length + r.bucket.pageErrors.length + r.bucket.failedResponses.length,
      routeError: r.error || null,
    }));
    for (const r of reports) manifest.routes.push({ persona, route: r.route, dir: path.join(persona, slug(r.route)) });
  }

  await browser.close();
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log("\nDONE → e2e/audit/out/manifest.json");
}

main().catch((e) => { console.error(e); process.exit(1); });
