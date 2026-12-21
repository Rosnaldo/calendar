import 'server-only';
import { and, asc, eq, notInArray } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../../db';
import {
  clients,
  employees,
  recurrentTaskEmployees,
  recurrentTasks,
  taskEmployees,
  tasks,
  teamDayEmployees,
  teamDayEmployeesHistory,
} from '../../db/schema';
import { describeDates, describeList, formatDay } from '../../lib/describeList';
import { compact, HttpError, notFound } from '../http';
import type * as v from '../validation';
import { hasFields, stillRunning } from './shared';

export const employeeRepo = {
  list: async () => (await db.select().from(employees).orderBy(asc(employees.createdAt))).map((r) => compact(r)),

  get: async (id: string) => {
    const [row] = await db.select().from(employees).where(eq(employees.id, id));
    if (!row) throw notFound('Empregado não encontrado');
    return compact(row);
  },

  create: async (data: z.output<typeof v.employeeCreate>) => {
    const [row] = await db.insert(employees).values(data).returning();
    return compact(row);
  },

  update: async (id: string, data: z.output<typeof v.employeeUpdate>) => {
    if (!hasFields(data)) return employeeRepo.get(id);
    const [row] = await db.update(employees).set(data).where(eq(employees.id, id)).returning();
    if (!row) throw notFound('Empregado não encontrado');
    return compact(row);
  },

  /**
   * Refused (409) while the employee is attached to a daily roster, a task or a
   * recurrence, checked in this order, each with its own message.
   */
  remove: async (id: string) => {
    await db.transaction(async (tx) => {
      // The lock keeps the employee from being scheduled until this finishes.
      const [row] = await tx.select({ id: employees.id }).from(employees).where(eq(employees.id, id)).for('update');
      if (!row) throw notFound('Empregado não encontrado');

      // Closed days have their own frozen copy: a roster left behind does not count.
      const closedDays = tx.select({ date: teamDayEmployeesHistory.date }).from(teamDayEmployeesHistory);
      const rosters = await tx
        .select({ date: teamDayEmployees.date })
        .from(teamDayEmployees)
        .where(and(eq(teamDayEmployees.employeeId, id), notInArray(teamDayEmployees.date, closedDays)));
      if (rosters.length) {
        throw new HttpError(
          409,
          `Este empregado está na escala de equipe de ${describeDates(rosters.map((r) => r.date))}. ` +
            'Retire-o da escala antes de excluir o cadastro.',
        );
      }

      const attachedTasks = await tx
        .select({ date: tasks.date, client: clients.name })
        .from(taskEmployees)
        .innerJoin(tasks, eq(tasks.id, taskEmployees.taskId))
        .leftJoin(clients, eq(clients.id, tasks.clientId))
        .where(eq(taskEmployees.employeeId, id))
        .orderBy(asc(tasks.date), asc(tasks.startHour));
      if (attachedTasks.length) {
        const list = describeList(attachedTasks.map((t) => `${t.client ?? 'sem cliente'} em ${formatDay(t.date)}`));
        throw new HttpError(
          409,
          `Este empregado está em tarefas: ${list}. Altere ou exclua essas tarefas antes de excluir o cadastro.`,
        );
      }

      const recurrences = await tx
        .select({ type: recurrentTasks.recurrenceType, date: recurrentTasks.date, client: clients.name })
        .from(recurrentTaskEmployees)
        .innerJoin(recurrentTasks, eq(recurrentTasks.id, recurrentTaskEmployees.recurrentTaskId))
        .leftJoin(clients, eq(clients.id, recurrentTasks.clientId))
        .where(and(eq(recurrentTaskEmployees.employeeId, id), stillRunning()))
        .orderBy(asc(recurrentTasks.date));
      if (recurrences.length) {
        const list = describeList(
          recurrences.map((r) =>
            [r.client ?? 'sem cliente', r.type && `(${r.type})`, `desde ${formatDay(r.date)}`].filter(Boolean).join(' '),
          ),
        );
        throw new HttpError(
          409,
          `Este empregado está em tarefas recorrentes: ${list}. ` +
            'Altere ou exclua essas recorrências antes de excluir o cadastro.',
        );
      }

      // What is left are closed days and ended recurrences, which no screen shows.
      await tx.delete(teamDayEmployees).where(eq(teamDayEmployees.employeeId, id));
      await tx.delete(recurrentTaskEmployees).where(eq(recurrentTaskEmployees.employeeId, id));
      await tx.delete(employees).where(eq(employees.id, id));
    });
  },
};
