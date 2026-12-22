import { pgSchema, timestamp, uuid } from 'drizzle-orm/pg-core';

// In the `neon_auth` schema, where Neon Auth keeps its users: someone added in
// the Neon Auth dashboard can log in here. Same layout as Neon Auth's tables
// (camelCase columns, uuid ids made by the database), so src/server/auth.ts sets
// generateId: 'uuid'. On prod Neon Auth created these tables; locally migration
// 0008 does. People who log in, unrelated to `employees`.
// Sessions and accounts are the only rows deleted by cascade (with their user).
export const neonAuth = pgSchema('neon_auth');

export const authId = () => uuid('id').primaryKey().defaultRandom();
export const authTimestamps = {
  createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updatedAt', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};
