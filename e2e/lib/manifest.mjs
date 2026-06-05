import fs from "fs";
import path from "path";
import { runDir } from "./artifacts.mjs";

// Append-only manifest of every row this run created, so cleanup can target exactly these ids.
function file() { return path.join(runDir(), "manifest.jsonl"); }

export function record(table, id, extra = {}) {
  if (!id) return;
  fs.appendFileSync(file(), JSON.stringify({ table, id, ...extra }) + "\n");
}

export function readManifest() {
  const f = file();
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
