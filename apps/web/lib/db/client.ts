import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

let cached: ReturnType<typeof drizzle<typeof schema>> | null = null;

/**
 * Lazy Postgres client. We don't connect on import so that pages/routes that
 * don't touch the DB still build cleanly when DATABASE_URL is missing.
 *
 * Webhook + Inngest worker are the only callers right now.
 */
export function getDb() {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add the Supabase connection string to apps/web/.env.local.",
    );
  }
  // `prepare: false` is required for Supabase's transaction pooler (port 6543).
  // Safe on session pooler too.
  const sql = postgres(url, { prepare: false, max: 5 });
  cached = drizzle(sql, { schema });
  return cached;
}

export { schema };
