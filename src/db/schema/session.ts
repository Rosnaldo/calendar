import { index, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authId, authTimestamps, neonAuth } from './neonAuth';
import { user } from './user';

export const session = neonAuth.table(
  'session',
  {
    id: authId(),
    expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ipAddress'),
    userAgent: text('userAgent'),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...authTimestamps,
  },
  (t) => [index('session_user_idx').on(t.userId)],
);
