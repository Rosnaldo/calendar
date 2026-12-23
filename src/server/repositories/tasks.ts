import 'server-only';
import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { taskEmployees, tasks } from '../../db/schema';
import { compact, notFound } from '../http';
import type * as v from '../validation';
import { dateFilters, employeeOut, hasFields, uniqueIds, type DateRange, type EmployeeRow } from './shared';
import { assertAttachedTask } from '../recurrenceExceptions';
import { assertMonthsOpen } from './closedMonths';

const WHAT = 'Tarefa não pode ser alterada';

const storedDate = async (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string) =>
  (await tx.select({ date: tasks.date }).from(tasks).where(eq(tasks.id, id)))[0]?.date;

const taskWith = { taskEmployees: { with: { employee: true } } } as const;

type TaskWithEmployees = typeof tasks.$inferSelect & {
  taskEmployees: { employee: EmployeeRow }[];
};

const taskOut = ({ taskEmployees: te, ...task }: TaskWithEmployees) => ({
  ...compact(task, ['teamId', 'clientId']),
  employees: te.map((x) => employeeOut(x.employee)),
});

export const taskRepo = {
  list: async (q: DateRange) => {
    const rows = await db.query.tasks.findMany({
      where: dateFilters(tasks, q),
      with: taskWith,
      orderBy: [asc(tasks.date), asc(tasks.startHour)],
    });
    return rows.map(taskOut);
  },

  get: async (id: string) => {
    const row = await db.query.tasks.findFirst({ where: eq(tasks.id, id), with: taskWith });
    if (!row) throw notFound('Tarefa não encontrada');
    return taskOut(row);
  },

  create: async ({ employees: refs, ...data }: z.output<typeof v.taskCreate>) => {
    const id = await db.transaction(async (tx) => {
      const [row] = await tx.insert(tasks).values(data).returning({ id: tasks.id });
      const ids = uniqueIds(refs);
      if (ids.length) {
        await tx.insert(taskEmployees).values(ids.map((employeeId) => ({ taskId: row.id, employeeId })));
      }
      await assertAttachedTask(tx, row.id);
      await assertMonthsOpen(tx, [data.date], WHAT);
      return row.id;
    });
    return taskRepo.get(id);
  },

  update: async (id: string, { employees: refs, ...data }: z.output<typeof v.taskUpdate>) => {
    await db.transaction(async (tx) => {
      // Neither from nor into a closed month
      await assertMonthsOpen(tx, [await storedDate(tx, id), data.date], WHAT);
      const [row] = hasFields(data)
        ? await tx.update(tasks).set(data).where(eq(tasks.id, id)).returning({ id: tasks.id })
        : await tx.select({ id: tasks.id }).from(tasks).where(eq(tasks.id, id));
      if (!row) throw notFound('Tarefa não encontrada');
      if (refs) {
        await tx.delete(taskEmployees).where(eq(taskEmployees.taskId, id));
        const ids = uniqueIds(refs);
        if (ids.length) {
          await tx.insert(taskEmployees).values(ids.map((employeeId) => ({ taskId: id, employeeId })));
        }
      }
      await assertAttachedTask(tx, id);
    });
    return taskRepo.get(id);
  },

  remove: async (id: string) => {
    const [row] = await db.transaction(async (tx) => {
      await assertMonthsOpen(tx, [await storedDate(tx, id)], WHAT);
      await tx.delete(taskEmployees).where(eq(taskEmployees.taskId, id));
      return tx.delete(tasks).where(eq(tasks.id, id)).returning({ id: tasks.id });
    });
    if (!row) throw notFound('Tarefa não encontrada');
  },
};
