import { pgTable, text } from 'drizzle-orm/pg-core';
import { newId, timestamps } from './columns';

export const employees = pgTable('employees', {
  id: text('id').primaryKey().$defaultFn(newId('emp')),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  ...timestamps,
});
