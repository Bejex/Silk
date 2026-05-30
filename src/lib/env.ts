// Fail-fast env validation. Only the two public Supabase vars are read client-side;
// never reference service-role/secret keys here (they must never reach the browser).
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
      "Copy .env.example to .env and fill the values."
  );
}

export const env = { SUPABASE_URL, SUPABASE_ANON_KEY } as const;
