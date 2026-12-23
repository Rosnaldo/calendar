import 'server-only';
import { and, asc, desc, eq, gte, lte, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { employees, recurrentTasks } from '../../db/schema';
import { businessToday } from '../businessDay';
import { compact } from '../http';
import type * as v from '../validation';

export type DateRange = z.output<typeof v.dateRangeQuery>;
export type EmployeeRow = typeof employees.$inferSelect;

export const hasFields = (data: object) => Object.values(data).some((val) => val !== undefined);

export const employeeOut = (e: EmployeeRow) => compact({ id: e.id, name: e.name, email: e.email, phone: e.phone });

/**
 * ORDER BY of a client or employee list: alphabetical (name, in Portuguese order) or by creation
 * date. Without `sortBy`, `fallback`; without `order`, names A→Z and newest first. The id
 * breaks ties, so pages of equal names or dates keep one order.
 */
export function listOrder(
  cols: { name: AnyColumn; createdAt: AnyColumn; id: AnyColumn },
  q: v.ListSort,
  fallback: Required<v.ListSort>,
): SQL[] {
  const sortBy = q.sortBy ?? fallback.sortBy;
  const order = q.order ?? (q.sortBy ? (sortBy === 'name' ? 'asc' : 'desc') : fallback.order);
  const dir = order === 'asc' ? asc : desc;
  // ICU's Portuguese order (accents and case don't split names apart): the database's own
  // collation may be byte order (C, or glibc-less images), which puts 'Álvaro' after 'Zé'.
  const key = sortBy === 'name' ? sql`${cols.name} collate "pt-BR-x-icu"` : sql`${cols.createdAt}`;
  return [dir(key), dir(cols.id)];
}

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
