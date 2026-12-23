import 'server-only';
import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { taskHistory } from '../../db/schema';
import { compact, notFound } from '../http';
import type * as v from '../validation';
import { dateFilters, hasFields, type DateRange } from './shared';
import { assertMonthsClosed } from './closedMonths';

const WHAT = 'Histórico não pode ser alterado';

const historyOut = (row: typeof taskHistory.$inferSelect) => compact(row, ['teamId', 'client']);

export const taskHistoryRepo = {
  list: async (q: DateRange) =>
    (
      await db
        .select()
        .from(taskHistory)
        .where(dateFilters(taskHistory, q))
        .orderBy(asc(taskHistory.date), asc(taskHistory.startHour))
    ).map(historyOut),

  get: async (id: string) => {
    const [row] = await db.select().from(taskHistory).where(eq(taskHistory.id, id));
    if (!row) throw notFound('Tarefa do histórico não encontrada');
    return historyOut(row);
  },

  create: async (data: z.output<typeof v.taskHistoryCreate>) => {
    await assertMonthsClosed(db, [data.date], WHAT);
    const [row] = await db.insert(taskHistory).values(data).returning();
    return historyOut(row);
  },

  update: async (id: string, data: z.output<typeof v.taskHistoryUpdate>) => {
    if (!hasFields(data)) return taskHistoryRepo.get(id);
    await assertMonthsClosed(db, [data.date], WHAT);
    const [row] = await db.update(taskHistory).set(data).where(eq(taskHistory.id, id)).returning();
    if (!row) throw notFound('Tarefa do histórico não encontrada');
    return historyOut(row);
  },

  remove: async (id: string) => {
    const [row] = await db.delete(taskHistory).where(eq(taskHistory.id, id)).returning({ id: taskHistory.id });
    if (!row) throw notFound('Tarefa do histórico não encontrada');
  },
};
