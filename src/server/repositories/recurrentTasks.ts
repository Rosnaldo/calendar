import 'server-only';
import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { recurrentTaskEmployees, recurrentTasks } from '../../db/schema';
import { compact, notFound } from '../http';
import type * as v from '../validation';
import { employeeOut, hasFields, uniqueIds, type DateRange, type EmployeeRow } from './shared';
import { assertRecurrentExceptions, freezePastOccurrences } from '../recurrenceExceptions';
import { recurrenceStart } from '../../utils';
import { assertMonthsOpen } from './closedMonths';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A recurrence starts, and has its exceptions, only in open months. Checked on the stored row. */
async function assertRecurrenceInOpenMonths(tx: Tx, id: string) {
  const [r] = await tx
    .select({ date: recurrentTasks.date, startFrom: recurrentTasks.startFrom, exceptions: recurrentTasks.exceptions })
    .from(recurrentTasks)
    .where(eq(recurrentTasks.id, id));
  if (!r) return;
  const rules = [...(r.exceptions?.exclusions ?? []), ...(r.exceptions?.substitutions ?? [])];
  await assertMonthsOpen(tx, [recurrenceStart({ date: r.date, startFrom: r.startFrom ?? undefined }), ...rules.map((x) => x.date)], 'Tarefa recorrente não pode ser alterada');
}

const recurrentWith = { recurrentTaskEmployees: { with: { employee: true } } } as const;

type RecurrentWithEmployees = typeof recurrentTasks.$inferSelect & {
  recurrentTaskEmployees: { employee: EmployeeRow }[];
};

const recurrentOut = ({ recurrentTaskEmployees: rte, ...task }: RecurrentWithEmployees) => ({
  ...compact(task, ['teamId', 'clientId']),
  isRecurrent: true as const,
  employees: rte.map((x) => employeeOut(x.employee)),
});

export const recurrentTaskRepo = {
  list: async (q: Pick<DateRange, 'teamId'>) => {
    const rows = await db.query.recurrentTasks.findMany({
      where: q.teamId ? eq(recurrentTasks.teamId, q.teamId) : undefined,
      with: recurrentWith,
      orderBy: [asc(recurrentTasks.date), asc(recurrentTasks.startHour)],
    });
    return rows.map(recurrentOut);
  },

  get: async (id: string) => {
    const row = await db.query.recurrentTasks.findFirst({
      where: eq(recurrentTasks.id, id),
      with: recurrentWith,
    });
    if (!row) throw notFound('Tarefa recorrente não encontrada');
    return recurrentOut(row);
  },

  create: async ({ employees: refs, ...data }: z.output<typeof v.recurrentTaskCreate>) => {
    const id = await db.transaction(async (tx) => {
      const [row] = await tx.insert(recurrentTasks).values(data).returning({ id: recurrentTasks.id });
      const ids = uniqueIds(refs);
      if (ids.length) {
        await tx
          .insert(recurrentTaskEmployees)
          .values(ids.map((employeeId) => ({ recurrentTaskId: row.id, employeeId })));
      }
      await assertRecurrentExceptions(tx, row.id);
      await assertRecurrenceInOpenMonths(tx, row.id);
      return row.id;
    });
    return recurrentTaskRepo.get(id);
  },

  update: async (id: string, { employees: refs, ...data }: z.output<typeof v.recurrentTaskUpdate>) => {
    await db.transaction(async (tx) => {
      // As it was before the edit: its past occurrences keep these options.
      const [before] = await tx.select().from(recurrentTasks).where(eq(recurrentTasks.id, id)).for('update');
      if (!before) throw notFound('Tarefa recorrente não encontrada');
      const beforeEmployees = await tx
        .select({ employeeId: recurrentTaskEmployees.employeeId })
        .from(recurrentTaskEmployees)
        .where(eq(recurrentTaskEmployees.recurrentTaskId, id));
      const [row] = hasFields(data)
        ? await tx.update(recurrentTasks).set(data).where(eq(recurrentTasks.id, id)).returning({ id: recurrentTasks.id })
        : await tx.select({ id: recurrentTasks.id }).from(recurrentTasks).where(eq(recurrentTasks.id, id));
      if (!row) throw notFound('Tarefa recorrente não encontrada');
      if (refs) {
        await tx.delete(recurrentTaskEmployees).where(eq(recurrentTaskEmployees.recurrentTaskId, id));
        const ids = uniqueIds(refs);
        if (ids.length) {
          await tx
            .insert(recurrentTaskEmployees)
            .values(ids.map((employeeId) => ({ recurrentTaskId: id, employeeId })));
        }
      }
      await freezePastOccurrences(tx, before, beforeEmployees.map((e) => e.employeeId));
      // Checked on the stored row, so a partial update (e.g. new weekdays) is covered too.
      await assertRecurrentExceptions(tx, id);
      await assertRecurrenceInOpenMonths(tx, id);
    });
    return recurrentTaskRepo.get(id);
  },

  remove: async (id: string) => {
    const [row] = await db.transaction(async (tx) => {
      await tx.delete(recurrentTaskEmployees).where(eq(recurrentTaskEmployees.recurrentTaskId, id));
      return tx.delete(recurrentTasks).where(eq(recurrentTasks.id, id)).returning({ id: recurrentTasks.id });
    });
    if (!row) throw notFound('Tarefa recorrente não encontrada');
  },
};
