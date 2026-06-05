import fs from "fs";
import path from "path";
import { runDir } from "./artifacts.mjs";

let _s;
export function scaffold() {
  if (_s) return _s;
  const f = path.join(runDir(), "scaffold.json");
  if (!fs.existsSync(f)) throw new Error("scaffold.json missing — run e2e/seed.mjs first.");
  _s = JSON.parse(fs.readFileSync(f, "utf8"));
  return _s;
}
