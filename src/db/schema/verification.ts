import { index, text, timestamp } from 'drizzle-orm/pg-core';
import { authId, authTimestamps, neonAuth } from './neonAuth';

export const verification = neonAuth.table(
  'verification',
  {
    id: authId(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
    ...authTimestamps,
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);
