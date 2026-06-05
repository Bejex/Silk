import fs from "fs";
import path from "path";
import { FIXTURES_DIR } from "./paths.mjs";

let _ids;
export function ids() {
  if (_ids) return _ids;
  const f = path.join(FIXTURES_DIR, "ids.json");
  if (!fs.existsSync(f)) throw new Error("fixtures/ids.json missing — run global-setup first.");
  _ids = JSON.parse(fs.readFileSync(f, "utf8"));
  return _ids;
}
export const profileId = (email) => ids().profiles[email];
export const deptId = (name) => ids().depts[name];
