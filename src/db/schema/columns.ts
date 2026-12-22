import { date, timestamp } from 'drizzle-orm/pg-core';

export const newId = (prefix: string) => () => `${prefix}-${crypto.randomUUID()}`;

export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

// YYYY-MM-DD strings, matching the frontend types.
export const day = (name: string) => date(name, { mode: 'string' });
