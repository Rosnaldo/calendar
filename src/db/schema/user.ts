import { boolean, text } from 'drizzle-orm/pg-core';
import { authId, authTimestamps, neonAuth } from './neonAuth';

export const user = neonAuth.table('user', {
  id: authId(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').default(false).notNull(),
  image: text('image'),
  ...authTimestamps,
});
