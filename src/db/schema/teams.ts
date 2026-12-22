import { integer, pgTable, text } from 'drizzle-orm/pg-core';
import { newId, timestamps } from './columns';

export const teams = pgTable('teams', {
  id: text('id').primaryKey().$defaultFn(newId('team')),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  position: integer('position').notNull().default(0), // display order
  ...timestamps,
});
