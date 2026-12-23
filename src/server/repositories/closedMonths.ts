import 'server-only';
import { asc } from 'drizzle-orm';
import { db } from '../../db';
import { closedMonths } from '../../db/schema';
import type { ClosedMonth } from '../../types';
import { formatMonth, monthKey } from '../../lib/closedMonths';
import { HttpError } from '../http';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const out = ({ id, year, month }: typeof closedMonths.$inferSelect): ClosedMonth => ({ id, year, month });

export const closedMonthRepo = {
  list: async (q: Tx | typeof db = db): Promise<ClosedMonth[]> =>
    (await q.select().from(closedMonths).orderBy(asc(closedMonths.year), asc(closedMonths.month))).map(out),
};

/** The closed months, as YYYY-MM keys. */
export const closedMonthKeys = async (q: Tx | typeof db = db): Promise<Set<string>> =>
  new Set((await closedMonthRepo.list(q)).map(monthKey));

/**
 * Refuses live data (tasks, recurrences, rosters) on a day of a closed month:
 * those days are frozen in history.
 */
export async function assertMonthsOpen(q: Tx | typeof db, dates: (string | null | undefined)[], what: string) {
  const days = dates.filter((d): d is string => !!d);
  if (!days.length) return;
  const closed = await closedMonthKeys(q);
  const day = days.find((d) => closed.has(monthKey(d)));
  if (day) throw new HttpError(409, `${what}: o mês de ${formatMonth(monthKey(day))} está fechado (${day})`);
}

/** Refuses history on a day of an open month: a day goes to history when its month is closed. */
export async function assertMonthsClosed(q: Tx | typeof db, dates: (string | null | undefined)[], what: string) {
  const days = dates.filter((d): d is string => !!d);
  if (!days.length) return;
  const closed = await closedMonthKeys(q);
  const day = days.find((d) => !closed.has(monthKey(d)));
  if (day) throw new HttpError(409, `${what}: o mês de ${formatMonth(monthKey(day))} ainda não foi fechado (${day})`);
}
