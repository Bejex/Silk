// Extract a human-readable message from anything a write can throw. Supabase's
// PostgrestError (and the storage/auth error shapes) are plain objects, NOT Error
// instances, so an `instanceof Error` check alone misses them — read `.message`
// defensively across all shapes (Error, PostgrestError, string).
export function errorMessage(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (typeof error === "object" && "message" in error) {
    const m = (error as { message?: unknown }).message;
    if (typeof m === "string" && m.trim()) return m;
  }
  return "";
}
