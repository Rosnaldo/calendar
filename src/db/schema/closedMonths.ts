import { pgTable, text, unique } from 'drizzle-orm/pg-core';
import { timestamps } from './columns';

/**
 * A closed month: its days are frozen in history. A month without a row is open,
 * holding only live tasks, recurrences and rosters. See src/server/closeMonth.ts.
 */
export const closedMonths = pgTable(
  'closed_months',
  {
    // closed-month-YYYY-MM, one per month (src/lib/closedMonths.ts)
    id: text('id').primaryKey(),
    year: text('year').notNull(), // YYYY
    month: text('month').notNull(), // MM, 01 to 12
    ...timestamps,
  },
  (t) => [unique('closed_months_one_per_month').on(t.year, t.month)],
);
