// notifications_inbox — member1 views and clears their in-app notification feed.
// Exercises: the /notifications page (grouped list, All/Unread filter, "Mark all read"),
// the live sidebar bell badge (.side-link[href="/notifications"] .count), and the
// notification table's recipient-scoped RLS.
//
// Seed reality: the dev seed only populates Dana Keller, so member1 starts with an EMPTY
// inbox. We first assert the empty state renders (per the task: never fail on empty). Then,
// because the notification table has NO client INSERT policy (clients can't create rows —
// only SECURITY DEFINER routing / the seed do), we use service() (the same path the seed
// uses) to add tagged, recorded UNREAD + READ rows for member1, exercise "Mark all read",
// and confirm read_at lands in the DB. Every created row is tag()'d + record()'d and deleted
// in cleanup; seeded rows are never touched.
import { contextFor } from "../lib/auth.mjs";
import { newResult, step, backend, created, finish } from "../lib/result.mjs";
import { attachRecorders, newBucket, shot } from "../lib/artifacts.mjs";
import { gotoApp } from "../lib/ui.mjs";
import { asUser, service } from "../lib/db.mjs";
import { pollUntil } from "../lib/waits.mjs";
import { record } from "../lib/manifest.mjs";
import { profileId, ids } from "../lib/ids.mjs";
import { tag } from "../lib/tag.mjs";
import { byKey } from "../fixtures/accounts.mjs";

export const meta = { name: "notifications_inbox", phase: 4, account: "member1" };

export default async function run({ browser }) {
  const r = newResult(meta.name, meta.account, meta.phase);
  const bucket = newBucket();
  const ctx = await contextFor(browser, meta.account);
  const page = await ctx.newPage();
  attachRecorders(page, bucket);

  const svc = service();
  const pid = profileId("member1@silk.test");
  const org = ids().org;
  const actor = profileId("owner1@silk.test"); // engineering boss as the actor on these rows
  const createdIds = [];

  try {
    // ---------------------------------------------------------------------
    // 1) Empty inbox: the page must work even with zero notifications.
    // ---------------------------------------------------------------------
    await gotoApp(page, "/notifications");
    await page.waitForSelector(".topbar .title", { timeout: 20000 });
    const title = (await page.locator(".topbar .title").first().textContent())?.trim();
    step(r, "notifications page loads", title === "Notifications" ? "pass" : "fail", `title=${title}`);

    await page.waitForSelector(".npage .np-list", { timeout: 20000 });
    // member1 has no notifications seeded -> empty state shows "You're all caught up".
    const emptyVisible = await page.locator(".np-empty .empty .et").first().isVisible().catch(() => false);
    const emptyText = emptyVisible
      ? (await page.locator(".np-empty .empty .et").first().textContent())?.trim()
      : "";
    step(r, "empty inbox renders caught-up state", emptyVisible ? "pass" : "fail",
      `empty=${emptyVisible} text=${emptyText}`);

    // Sidebar bell badge should be absent at zero unread (count is undefined -> no .count span).
    const badgeAtZero = await page.locator('.side-link[href="/notifications"] .count').count();
    step(r, "bell badge hidden at zero unread", badgeAtZero === 0 ? "pass" : "fail",
      `badge spans=${badgeAtZero}`);

    // Backend (RLS): member1 genuinely sees an empty feed (ground truth confirms none exist).
    const sbUser = await asUser(byKey(meta.account));
    const { data: feed0 } = await sbUser.from("notification").select("id");
    backend(r, {
      query: "notification select as member1 (RLS) — empty feed before seeding",
      mode: "user-scoped",
      expected: "0 rows",
      actual: `${feed0?.length ?? 0}`,
      pass: (feed0?.length ?? 0) === 0,
    });
    r.evidence.screenshots.push(await shot(page, "notifications_empty"));

    // ---------------------------------------------------------------------
    // 2) Seed tagged rows for member1 via service (additive; recorded; cleaned up).
    //    3 unread (one a hand-off action row) + 1 already-read.
    // ---------------------------------------------------------------------
    const rows = [
      { type: "assigned", scope: "task", body: tag("assigned you a task"), action: false, read_at: null },
      { type: "mention", scope: "task", body: tag("mentioned you in a comment"), action: false, read_at: null },
      { type: "handoff", scope: "handoff", body: tag("requested a hand-off"), action: true, read_at: null },
      { type: "approved", scope: "project", body: tag("approved a gate"), action: false, read_at: new Date().toISOString() },
    ];
    const { data: inserted, error: insErr } = await svc
      .from("notification")
      .insert(rows.map((row) => ({ org_id: org, recipient_id: pid, actor_id: actor, scope_id: null, ...row })))
      .select("id, read_at");
    if (insErr) throw new Error(`seed notifications failed: ${insErr.message}`);
    for (const row of inserted ?? []) {
      createdIds.push(row.id);
      record("notification", row.id);
      created(r, "notification", row.id, "ZZTEST");
    }
    const expectedUnread = rows.filter((x) => x.read_at === null).length; // 3
    step(r, "seed tagged notifications (3 unread + 1 read)",
      (inserted?.length ?? 0) === rows.length ? "pass" : "fail",
      `inserted=${inserted?.length ?? 0}`);

    // ---------------------------------------------------------------------
    // 3) Reload: rows render, unread badge + pip reflect the unread count.
    // ---------------------------------------------------------------------
    await gotoApp(page, "/notifications");
    await page.waitForSelector(".npage .np-list .nrow", { timeout: 20000 });

    // Only count OUR tagged rows so we never depend on (or assert against) seeded data.
    const taggedRows = page.locator(".npage .np-list .nrow", { hasText: "ZZTEST" });
    const taggedCount = await pollUntil(
      async () => await taggedRows.count(),
      (n) => n >= rows.length,
      { timeout: 15000, interval: 400, label: "tagged notification rows render" },
    ).catch(async () => await taggedRows.count());
    step(r, "tagged notification rows render", taggedCount >= rows.length ? "pass" : "fail",
      `tagged rows=${taggedCount}`);

    const taggedUnread = await page.locator(".npage .np-list .nrow.unread", { hasText: "ZZTEST" }).count();
    step(r, "unread rows shown unread", taggedUnread === expectedUnread ? "pass" : "fail",
      `unread tagged=${taggedUnread} expected=${expectedUnread}`);

    // hand-off action row exposes inline Accept/Decline (action && unread).
    const actsVisible = await page.locator(".npage .np-list .nrow", { hasText: "requested a hand-off" })
      .locator(".n-acts").count();
    step(r, "hand-off action row offers Accept/Decline", actsVisible > 0 ? "pass" : "fail",
      `n-acts=${actsVisible}`);

    // Sidebar bell badge reflects unread. member1 has only our tagged rows, so count == 3.
    const badge = page.locator('.side-link[href="/notifications"] .count').first();
    await badge.waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
    const badgeText = (await badge.textContent().catch(() => ""))?.trim();
    step(r, "sidebar bell badge reflects unread", badgeText === String(expectedUnread) ? "pass" : "fail",
      `badge=${badgeText} expected=${expectedUnread}`);

    // The "Unread" filter pip in the header segment.
    const pipText = (await page.locator(".np-head .seg .pip").first().textContent().catch(() => ""))?.trim();
    step(r, "unread pip reflects unread", pipText === String(expectedUnread) ? "pass" : "fail",
      `pip=${pipText} expected=${expectedUnread}`);

    r.evidence.screenshots.push(await shot(page, "notifications_unread"));

    // ---------------------------------------------------------------------
    // 4) Click "Mark all read" and assert the UI clears unread state.
    // ---------------------------------------------------------------------
    const markAll = page.locator(".np-head button", { hasText: "Mark all read" }).first();
    await markAll.waitFor({ state: "visible", timeout: 10000 });
    const disabledBefore = await markAll.isDisabled();
    step(r, "mark-all-read enabled while unread > 0", disabledBefore === false ? "pass" : "fail",
      `disabled=${disabledBefore}`);
    await markAll.click();

    // After marking read, no tagged row should remain unread and the badge should vanish.
    await pollUntil(
      async () => await page.locator(".npage .np-list .nrow.unread", { hasText: "ZZTEST" }).count(),
      (n) => n === 0,
      { timeout: 12000, interval: 400, label: "all tagged rows marked read in UI" },
    ).catch(() => {});
    const unreadAfter = await page.locator(".npage .np-list .nrow.unread", { hasText: "ZZTEST" }).count();
    step(r, "no unread rows remain (UI)", unreadAfter === 0 ? "pass" : "fail", `unread tagged=${unreadAfter}`);

    await pollUntil(
      async () => await page.locator('.side-link[href="/notifications"] .count').count(),
      (n) => n === 0,
      { timeout: 12000, interval: 400, label: "bell badge clears" },
    ).catch(() => {});
    const badgeAfter = await page.locator('.side-link[href="/notifications"] .count').count();
    step(r, "sidebar bell badge cleared after mark-all-read", badgeAfter === 0 ? "pass" : "fail",
      `badge spans=${badgeAfter}`);

    const disabledAfter = await markAll.isDisabled();
    step(r, "mark-all-read disabled at zero unread", disabledAfter === true ? "pass" : "fail",
      `disabled=${disabledAfter}`);

    r.evidence.screenshots.push(await shot(page, "notifications_all_read"));

    // ---------------------------------------------------------------------
    // 5) Backend assertions: read_at landed; RLS visibility holds.
    // ---------------------------------------------------------------------
    // Ground truth: all of member1's tagged rows now have read_at set.
    const { data: afterRows } = await svc
      .from("notification")
      .select("id, read_at, recipient_id")
      .in("id", createdIds);
    const allRead = (afterRows?.length ?? 0) === createdIds.length
      && (afterRows ?? []).every((n) => n.read_at !== null);
    backend(r, {
      query: "notification.read_at for member1's tagged rows (service) — all non-null after mark-all-read",
      mode: "service-role",
      expected: `${createdIds.length} rows, all read_at set`,
      actual: `rows=${afterRows?.length ?? 0} read=${(afterRows ?? []).filter((n) => n.read_at).length}`,
      pass: allRead,
    });

    // RLS oracle: member1 sees exactly their own rows, all read, nobody else's leak in.
    const { data: feedU } = await sbUser
      .from("notification")
      .select("id, read_at, recipient_id");
    const mineOnly = (feedU ?? []).length > 0 && (feedU ?? []).every((n) => n.recipient_id === pid);
    const noneUnread = (feedU ?? []).every((n) => n.read_at !== null);
    backend(r, {
      query: "notification select as member1 (RLS) — own rows only, all read",
      mode: "user-scoped",
      expected: "all rows recipient=member1 and read_at set",
      actual: `count=${feedU?.length ?? 0} mineOnly=${mineOnly} noneUnread=${noneUnread}`,
      pass: mineOnly && noneUnread,
    });
  } catch (e) {
    step(r, "unexpected error", "fail", e?.message, await shot(page, "notifications_inbox_error"));
  } finally {
    // Cleanup: remove only the tagged rows this run created (additive-only invariant).
    try {
      if (createdIds.length) await svc.from("notification").delete().in("id", createdIds);
    } catch { /* best-effort cleanup */ }
    await ctx.close();
  }
  return finish(r, bucket);
}
