import 'server-only';
import { and, asc, desc, eq, gte, lte, max, notInArray, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { db } from '../db';
import {
  clients,
  employees,
  recurrentTaskEmployees,
  recurrentTasks,
  taskEmployees,
  taskHistory,
  tasks,
  teamDayEmployees,
  teams,
  teamsPerDayHistory,
} from '../db/schema';
import { describeDates, describeList, formatDay } from '../lib/describeList';
import { businessToday } from './businessDay';
import { compact, deleteUnused, HttpError, notFound } from './http';
import type * as v from './validation';

type DateRange = z.output<typeof v.dateRangeQuery>;
type EmployeeRow = typeof employees.$inferSelect;

const hasFields = (data: object) => Object.values(data).some((val) => val !== undefined);

const employeeOut = (e: EmployeeRow) => compact({ id: e.id, name: e.name, email: e.email, phone: e.phone });

const uniqueIds = (refs?: { id: string }[]) => [...new Set((refs ?? []).map((r) => r.id))];

function dateFilters(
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
function stillRunning(): SQL {
  const lastDay = sql`coalesce(${recurrentTasks.limiteDate}, ${recurrentTasks.validUntil})`;
  return sql`(${lastDay} is null or ${lastDay} >= ${businessToday()})`;
}

// ---- Clients -----------------------------------------------------------------
export const clientRepo = {
  list: async () => (await db.select().from(clients).orderBy(desc(clients.createdAt))).map((r) => compact(r)),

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

// ---- Employees ---------------------------------------------------------------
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
      const closedDays = tx.select({ date: teamsPerDayHistory.date }).from(teamsPerDayHistory);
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

// ---- Teams -------------------------------------------------------------------
export const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'equipe';

export const teamRepo = {
  list: async () => (await db.select().from(teams).orderBy(asc(teams.position), asc(teams.createdAt))).map((r) => compact(r)),

  get: async (id: string) => {
    const [row] = await db.select().from(teams).where(eq(teams.id, id));
    if (!row) throw notFound('Equipe não encontrada');
    return compact(row);
  },

  create: async (data: z.output<typeof v.teamCreate>) => {
    let position = data.position;
    if (position === undefined) {
      const [{ last }] = await db.select({ last: max(teams.position) }).from(teams);
      position = (last ?? -1) + 1;
    }
    const [row] = await db
      .insert(teams)
      .values({ ...data, position, slug: data.slug ?? slugify(data.name) })
      .returning();
    return compact(row);
  },

  update: async (id: string, data: z.output<typeof v.teamUpdate>) => {
    if (!hasFields(data)) return teamRepo.get(id);
    const [row] = await db.update(teams).set(data).where(eq(teams.id, id)).returning();
    if (!row) throw notFound('Equipe não encontrada');
    return compact(row);
  },

  remove: async (id: string) => {
    const [row] = await deleteUnused(
      () => db.delete(teams).where(eq(teams.id, id)).returning({ id: teams.id }),
      'Equipe possui escalas; exclua essas escalas antes',
    );
    if (!row) throw notFound('Equipe não encontrada');
  },
};

// ---- Tasks -------------------------------------------------------------------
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
      return row.id;
    });
    return taskRepo.get(id);
  },

  update: async (id: string, { employees: refs, ...data }: z.output<typeof v.taskUpdate>) => {
    await db.transaction(async (tx) => {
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
    });
    return taskRepo.get(id);
  },

  remove: async (id: string) => {
    const [row] = await db.transaction(async (tx) => {
      await tx.delete(taskEmployees).where(eq(taskEmployees.taskId, id));
      return tx.delete(tasks).where(eq(tasks.id, id)).returning({ id: tasks.id });
    });
    if (!row) throw notFound('Tarefa não encontrada');
  },
};

// ---- Recurrent tasks ---------------------------------------------------------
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
      return row.id;
    });
    return recurrentTaskRepo.get(id);
  },

  update: async (id: string, { employees: refs, ...data }: z.output<typeof v.recurrentTaskUpdate>) => {
    await db.transaction(async (tx) => {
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

// ---- Task history ------------------------------------------------------------
const historyOut = (row: typeof taskHistory.$inferSelect) => compact(row, ['teamId', 'clientId']);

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
    const [row] = await db.insert(taskHistory).values(data).returning();
    return historyOut(row);
  },

  update: async (id: string, data: z.output<typeof v.taskHistoryUpdate>) => {
    if (!hasFields(data)) return taskHistoryRepo.get(id);
    const [row] = await db.update(taskHistory).set(data).where(eq(taskHistory.id, id)).returning();
    if (!row) throw notFound('Tarefa do histórico não encontrada');
    return historyOut(row);
  },

  remove: async (id: string) => {
    const [row] = await db.delete(taskHistory).where(eq(taskHistory.id, id)).returning({ id: taskHistory.id });
    if (!row) throw notFound('Tarefa do histórico não encontrada');
  },
};
