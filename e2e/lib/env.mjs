// Central env + constants. Self-loads the repo-root .env so scripts work with a plain `node e2e/<script>.mjs`.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.resolve(__dirname, "../../.env");

// Minimal dotenv parser — node's --env-file silently skips some lines, so we parse ourselves.
function loadDotenv(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    // Overwrite empty/undefined (the shell pre-exports some keys as ""), but keep genuinely-set values.
    if (!process.env[key]) process.env[key] = val;
  }
}
loadDotenv(ENV_FILE);

export const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
export const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
export const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Seeded Northwind org + key departments (stable seed UUIDs — DO NOT MUTATE seeded rows).
export const ORG_ID = "00000000-0000-4000-a000-000000000001";
export const DEPT_ENGINEERING = "00000000-0000-4000-a000-00000000d001";
export const DEPT_SECURITY = "00000000-0000-4000-a000-00000000d005";

if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
  throw new Error(`Missing Supabase env (URL:${!!SUPABASE_URL} ANON:${!!ANON_KEY} SERVICE:${!!SERVICE_KEY}). Check ${ENV_FILE}`);
}
