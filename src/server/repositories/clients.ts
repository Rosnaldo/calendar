import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import { clients, recurrentTasks, tasks } from '../../db/schema';
import { describeDates, describeList, formatDay } from '../../lib/describeList';
import { compact, HttpError, notFound } from '../http';
import type * as v from '../validation';
import { hasFields, listOrder, stillRunning } from './shared';

export const clientRepo = {
  /** Newest first unless `q` says otherwise. */
  list: async (q: v.ListSort = {}) =>
    (await db.select().from(clients).orderBy(...listOrder(clients, q, { sortBy: 'createdAt', order: 'desc' }))).map((r) =>
      compact(r),
    ),

  get: async (id: string) => {
    const [row] = await db.select().from(clients).where(eq(clients.id, id));
    if (!row) throw notFound('Cliente não encontrado');
    return compact(row);
  },

  create: async (data: z.output<typeof v.clientCreate>) => {
    const [row] = await db.insert(clients).values(data).returning();
    return compact(row);
  },

  update: async (id: string, data: z.output<typeof v.clientUpdate>) => {
    if (!hasFields(data)) return clientRepo.get(id);
    const [row] = await db.update(clients).set(data).where(eq(clients.id, id)).returning();
    if (!row) throw notFound('Cliente não encontrado');
    return compact(row);
  },

  /**
   * Refused (409) while the client is attached to a task or a recurrence,
   * checked in this order, each with its own message.
   */
  remove: async (id: string) => {
    await db.transaction(async (tx) => {
      // The lock keeps new tasks from using the client until this finishes.
      const [row] = await tx.select({ id: clients.id }).from(clients).where(eq(clients.id, id)).for('update');
      if (!row) throw notFound('Cliente não encontrado');

      const attachedTasks = await tx.select({ date: tasks.date }).from(tasks).where(eq(tasks.clientId, id));
      if (attachedTasks.length) {
        throw new HttpError(
          409,
          `Este cliente tem tarefas em ${describeDates(attachedTasks.map((t) => t.date))}. ` +
            'Altere ou exclua essas tarefas antes de excluir o cadastro.',
        );
      }

      const recurrences = await tx
        .select({ type: recurrentTasks.recurrenceType, date: recurrentTasks.date })
        .from(recurrentTasks)
        .where(and(eq(recurrentTasks.clientId, id), stillRunning()))
        .orderBy(asc(recurrentTasks.date));
      if (recurrences.length) {
        const list = describeList(
          recurrences.map((r) => [r.type, `desde ${formatDay(r.date)}`].filter(Boolean).join(' ')),
        );
        throw new HttpError(
          409,
          `Este cliente tem tarefas recorrentes: ${list}. ` +
            'Altere ou exclua essas recorrências antes de excluir o cadastro.',
        );
      }

      // Ended recurrences, which no screen shows, are kept without the client.
      await tx.update(recurrentTasks).set({ clientId: null }).where(eq(recurrentTasks.clientId, id));
      await tx.delete(clients).where(eq(clients.id, id));
    });
  },
};
