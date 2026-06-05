import { BASE_URL } from "./env.mjs";

export async function gotoApp(page, path) {
  await page.goto(BASE_URL + path, { waitUntil: "domcontentloaded" });
}

// Register a one-shot handler for the next window.prompt/confirm (file rename/delete use these).
export function acceptDialogOnce(page, value) {
  page.once("dialog", (d) => (value != null ? d.accept(value) : d.accept()));
}
export function dismissDialogOnce(page) {
  page.once("dialog", (d) => d.dismiss());
}

// dnd-kit PointerSensor has a 5px activation threshold — a plain dragTo registers as a click
// (which opens the task). Move in stepped increments past the threshold, then to the column.
export async function dragCardToColumn(page, taskKey, toCol) {
  const card = page.locator(`.tcard[data-key="${taskKey}"]`).first();
  await card.scrollIntoViewIfNeeded();
  const b = await card.boundingBox();
  const target = page.locator(`[data-col="${toCol}"]`).first();
  const t = await target.boundingBox();
  if (!b || !t) throw new Error(`dragCardToColumn: missing bounding box (card=${!!b} col=${!!t})`);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 8, b.y + b.height / 2 + 8, { steps: 6 }); // cross 5px threshold
  await page.mouse.move(t.x + t.width / 2, t.y + 50, { steps: 16 });
  await page.mouse.move(t.x + t.width / 2, t.y + 60, { steps: 4 });
  await page.mouse.up();
}
