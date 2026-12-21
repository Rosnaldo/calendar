import 'server-only';
import { and, eq, gte, lte, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { employees, recurrentTasks } from '../../db/schema';
import { businessToday } from '../businessDay';
import { compact } from '../http';
import type * as v from '../validation';

export type DateRange = z.output<typeof v.dateRangeQuery>;
export type EmployeeRow = typeof employees.$inferSelect;

export const hasFields = (data: object) => Object.values(data).some((val) => val !== undefined);

export const employeeOut = (e: EmployeeRow) => compact({ id: e.id, name: e.name, email: e.email, phone: e.phone });

/** Ids of the employees sent with a task, without repeats. */
export const uniqueIds = (refs?: { id: string }[]) => [...new Set((refs ?? []).map((r) => r.id))];

export function dateFilters(
  cols: { date: AnyColumn; teamId: AnyColumn },
  q: DateRange,
): SQL | undefined {
  const conds: SQL[] = [];
  if (q.date) conds.push(eq(cols.date, q.date));
  if (q.from) conds.push(gte(cols.date, q.from));
  if (q.to) conds.push(lte(cols.date, q.to));
  if (q.teamId) conds.push(eq(cols.teamId, q.teamId));
  return conds.length ? and(...conds) : undefined;
}

/** Recurrences that have not ended. No screen shows the ended ones. */
export function stillRunning(): SQL {
  const lastDay = sql`coalesce(${recurrentTasks.limiteDate}, ${recurrentTasks.validUntil})`;
  return sql`(${lastDay} is null or ${lastDay} >= ${businessToday()})`;
}
