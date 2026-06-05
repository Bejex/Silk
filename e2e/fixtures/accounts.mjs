// The 10 role test accounts (+ dana). Passwords come from .env (gitignored) — never hardcode.
import "../lib/env.mjs"; // side-effect: loads repo-root .env into process.env

export const PASSWORD = process.env.E2E_PASSWORD;
const DANA_PASSWORD = process.env.E2E_DANA_PASSWORD;

if (!PASSWORD || !DANA_PASSWORD) {
  throw new Error(
    "Missing E2E_PASSWORD / E2E_DANA_PASSWORD in .env (see .env.example). " +
      "These hold the shared @silk.test test password and dana's demo password.",
  );
}

export const ACCOUNTS = [
  { key: "shareholder1", email: "shareholder1@silk.test", password: PASSWORD, orgRole: "shareholder" },
  { key: "shareholder2", email: "shareholder2@silk.test", password: PASSWORD, orgRole: "shareholder" },
  { key: "admin1", email: "admin1@silk.test", password: PASSWORD, orgRole: "admin" },
  { key: "admin2", email: "admin2@silk.test", password: PASSWORD, orgRole: "admin" },
  { key: "owner1", email: "owner1@silk.test", password: PASSWORD, orgRole: "member", dept: "Engineering", deptRole: "owner" },
  { key: "owner2", email: "owner2@silk.test", password: PASSWORD, orgRole: "member", dept: "Security", deptRole: "owner" },
  { key: "pm1", email: "pm1@silk.test", password: PASSWORD, orgRole: "member", dept: "Engineering", deptRole: "pm" },
  { key: "pm2", email: "pm2@silk.test", password: PASSWORD, orgRole: "member", dept: "Security", deptRole: "pm" },
  { key: "member1", email: "member1@silk.test", password: PASSWORD, orgRole: "member", dept: "Engineering", deptRole: "member" },
  { key: "member2", email: "member2@silk.test", password: PASSWORD, orgRole: "member", dept: "Security", deptRole: "member" },
  { key: "dana", email: "dana@northwind.co", password: DANA_PASSWORD, orgRole: "admin" },
];

export const byKey = (k) => ACCOUNTS.find((a) => a.key === k);
