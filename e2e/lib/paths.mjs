import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const E2E_DIR = path.resolve(__dirname, "..");
export const AUTH_DIR = path.join(E2E_DIR, ".auth");
export const ARTIFACTS_DIR = path.join(E2E_DIR, "artifacts");
export const FIXTURES_DIR = path.join(E2E_DIR, "fixtures");
const RUN_ID_FILE = path.join(E2E_DIR, ".run-id");

export function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); return d; }

export function setRunId(id) { fs.writeFileSync(RUN_ID_FILE, id); return id; }

export function runId() {
  if (process.env.RUN_ID) return process.env.RUN_ID;
  if (fs.existsSync(RUN_ID_FILE)) return fs.readFileSync(RUN_ID_FILE, "utf8").trim();
  throw new Error("RUN_ID not set — run e2e/global-setup.mjs first (or set RUN_ID env).");
}
