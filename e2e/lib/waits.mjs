export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Poll fn() until pred(result) is truthy, or throw on timeout. Never use fixed sleeps for realtime.
export async function pollUntil(fn, pred, { timeout = 15000, interval = 400, label = "poll" } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try { last = await fn(); if (pred(last)) return last; } catch (e) { last = e; }
    await sleep(interval);
  }
  let dump; try { dump = JSON.stringify(last); } catch { dump = String(last); }
  throw new Error(`pollUntil timeout [${label}] after ${timeout}ms; last=${(dump || "").slice(0, 200)}`);
}
