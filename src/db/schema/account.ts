import { index, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { authId, authTimestamps, neonAuth } from './neonAuth';
import { user } from './user';

/** Login methods of a user (the Google account, linked on the first login). */
export const account = neonAuth.table(
  'account',
  {
    id: authId(),
    accountId: text('accountId').notNull(),
    providerId: text('providerId').notNull(),
    userId: uuid('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('accessToken'),
    refreshToken: text('refreshToken'),
    idToken: text('idToken'),
    accessTokenExpiresAt: timestamp('accessTokenExpiresAt', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    ...authTimestamps,
  },
  (t) => [index('account_user_idx').on(t.userId)],
);
