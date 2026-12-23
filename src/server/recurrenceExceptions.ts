import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import type { RecurrentTask, SubstitutionRule } from '../types';
import { db } from '../db';
import { recurrentTasks, taskEmployees, tasks } from '../db/schema';
import { previousDay } from '../lib/dayClosing';
import { pastOccurrencesToFreeze } from '../lib/pastOccurrences';
import { exclusionsOffSchedule } from '../utils';
import { businessToday } from './businessDay';
import { HttpError } from './http';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const asRecurrent = (row: typeof recurrentTasks.$inferSelect) => row as unknown as RecurrentTask;
const day = (d: string) => d.split('-').reverse().join('/');

/**
 * Exclusions fall on occurrences of the recurrence. Substitutions are free of its schedule
 * (one per day, checked by validation): on an occurrence they take its place, elsewhere
 * they are additional days.
 */
export async function assertRecurrentExceptions(tx: Tx, id: string) {
  const [row] = await tx.select().from(recurrentTasks).where(eq(recurrentTasks.id, id));
  if (!row) return;
  const offExclusions = exclusionsOffSchedule(asRecurrent(row));
  if (offExclusions.length) {
    throw new HttpError(400, `Exclusão em data sem ocorrência da recorrência: ${offExclusions.map(day).join(', ')}`);
  }
}

/** A substitution task is on the date of one of its recurrent task's substitution rules. */
export async function assertAttachedTask(tx: Tx, id: string) {
  const [task] = await tx.select().from(tasks).where(eq(tasks.id, id));
  if (!task?.isSubstitutionTask) return;
  if (!task.recurrentTaskId || !task.originalDate) {
    throw new HttpError(400, 'A tarefa de substituição precisa da tarefa recorrente e da data da sua regra');
  }
  if (task.date !== task.originalDate) {
    throw new HttpError(400, 'A tarefa de substituição deve ficar na data da sua regra');
  }
  const [parent] = await tx.select().from(recurrentTasks).where(eq(recurrentTasks.id, task.recurrentTaskId));
  if (!parent) throw new HttpError(400, 'Tarefa recorrente da substituição não encontrada');
  // Its recurrence is saved first, with the rule of this date.
  if (!parent.exceptions?.substitutions?.some((s) => s.date === task.date)) {
    throw new HttpError(400, `A recorrência não tem substituição em ${day(task.date)}`);
  }
}

/**
 * After a recurrence is edited, its past occurrences (up to yesterday) keep what they were:
 * each one still without substitution or exclusion gets a substitution task with the
 * recurrence's options from before the edit (team, client, hours, notes, employees).
 * A substitution task of that date already there without its rule (sent by a client that had
 * not seen the rule yet) gets the rule back instead of a second task.
 */
export async function freezePastOccurrences(
  tx: Tx,
  before: typeof recurrentTasks.$inferSelect,
  beforeEmployeeIds: string[],
) {
  const [after] = await tx.select().from(recurrentTasks).where(eq(recurrentTasks.id, before.id));
  if (!after) return;
  const dates = pastOccurrencesToFreeze(asRecurrent(before), asRecurrent(after), previousDay(businessToday()));
  if (!dates.length) return;

  const orphans = await tx
    .select({ id: tasks.id, originalDate: tasks.originalDate })
    .from(tasks)
    .where(
      and(
        eq(tasks.recurrentTaskId, before.id),
        eq(tasks.isSubstitutionTask, true),
        inArray(tasks.originalDate, dates),
      ),
    );

  const rules: SubstitutionRule[] = [];
  const newTasks: (typeof tasks.$inferInsert)[] = [];
  for (const date of dates) {
    let taskId = orphans.find((t) => t.originalDate === date)?.id;
    if (!taskId) {
      taskId = `substitution-${before.id}-${date}-${crypto.randomUUID()}`;
      newTasks.push({
        id: taskId,
        teamId: before.teamId,
        clientId: before.clientId,
        date,
        startHour: before.startHour,
        duration: before.duration,
        clientNotes: before.clientNotes,
        isSubstitutionTask: true,
        recurrentTaskId: before.id,
        originalDate: date,
      });
    }
    rules.push({ id: `sub-${crypto.randomUUID()}`, taskId, date });
  }

  const CHUNK = 500;
  for (let i = 0; i < newTasks.length; i += CHUNK) {
    await tx.insert(tasks).values(newTasks.slice(i, i + CHUNK));
  }
  const links = newTasks.flatMap((t) => beforeEmployeeIds.map((employeeId) => ({ taskId: t.id!, employeeId })));
  for (let i = 0; i < links.length; i += CHUNK) {
    await tx.insert(taskEmployees).values(links.slice(i, i + CHUNK));
  }
  await tx
    .update(recurrentTasks)
    .set({
      exceptions: {
        ...after.exceptions,
        substitutions: [...(after.exceptions?.substitutions ?? []), ...rules].sort((a, b) => a.date.localeCompare(b.date)),
      },
    })
    .where(eq(recurrentTasks.id, before.id));
}
