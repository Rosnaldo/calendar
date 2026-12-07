import 'server-only';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  // prepare:false keeps it compatible with Neon's connection pooler.
  const client = postgres(url, { prepare: false, max: 5 });
  return drizzle(client, { schema });
}

export type Db = ReturnType<typeof createDb>;

// One client per process, reused across hot reloads in dev and across
// invocations of a warm serverless instance.
const globalForDb = globalThis as unknown as { db?: Db };

function getDb(): Db {
  return (globalForDb.db ??= createDb());
}

/**
 * Created on first use rather than on import, so `next build` can load the
 * route modules without DATABASE_URL being set.
 */
export const db = new Proxy({} as Db, {
  get: (_target, prop) => Reflect.get(getDb(), prop),
});
