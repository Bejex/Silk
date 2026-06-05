import fs from "fs";
import path from "path";
import { ARTIFACTS_DIR, ensureDir, runId } from "./paths.mjs";

export function runDir() { return ensureDir(path.join(ARTIFACTS_DIR, runId())); }

// Fresh evidence bucket; pass to attachRecorders + finish().
export function newBucket() { return { consoleErrors: [], pageErrors: [], failedResponses: [] }; }

// Record console errors, uncaught page errors, failed requests, and >=400 API/RLS responses.
export function attachRecorders(page, bucket) {
  page.on("console", (m) => { if (m.type() === "error") bucket.consoleErrors.push(m.text().slice(0, 400)); });
  page.on("pageerror", (e) => bucket.pageErrors.push(String(e?.message || e).slice(0, 400)));
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.includes("/rest/v1") || u.includes("/rpc/") || u.includes("/storage/v1") || u.includes("/auth/v1") || u.includes("/realtime/"))
      bucket.failedResponses.push(`FAILREQ ${r.method()} ${u} :: ${r.failure()?.errorText}`);
  });
  page.on("response", async (r) => {
    try {
      const u = r.url(); const s = r.status();
      if (s >= 400 && (u.includes("/rest/v1") || u.includes("/rpc/") || u.includes("/storage/v1") || u.includes("/auth/v1"))) {
        let body = ""; try { body = (await r.text()).slice(0, 300); } catch {}
        bucket.failedResponses.push(`HTTP ${s} ${r.request().method()} ${u} :: ${body}`);
      }
    } catch {}
  });
}

export async function shot(page, label) {
  const dir = ensureDir(path.join(runDir(), "shots"));
  const file = path.join(dir, label.replace(/[^a-z0-9._-]+/gi, "_") + ".png");
  await page.screenshot({ path: file }).catch(() => {});
  return file;
}
