import { sql } from 'drizzle-orm';
import { bigint, integer, pgTable, text } from 'drizzle-orm/pg-core';

/** Login attempts per IP, shared by all serverless instances. Ours, so in `public`. */
export const rateLimit = pgTable('rate_limit', {
  // Made by the database, like every auth id (generateId: 'uuid' in auth.ts).
  id: text('id').primaryKey().default(sql`gen_random_uuid()::text`),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
