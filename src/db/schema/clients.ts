import { pgTable, text } from 'drizzle-orm/pg-core';
import { newId, timestamps } from './columns';

export const clients = pgTable('clients', {
  id: text('id').primaryKey().$defaultFn(newId('client')),
  name: text('name').notNull(),
  address: text('address'),
  addressComplement: text('address_complement'),
  phone: text('phone'),
  email: text('email'),
  ...timestamps,
});
