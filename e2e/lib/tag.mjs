import { runId } from "./paths.mjs";

// Every row this harness creates is tagged so cleanup can find it and never touch seeded data.
export const prefix = () => `ZZTEST ${runId()}`;
export const tag = (s) => `${prefix()} ${s}`;
export const isTagged = (s) => typeof s === "string" && s.startsWith("ZZTEST ");
