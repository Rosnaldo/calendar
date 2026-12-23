import 'server-only';
import { eq } from 'drizzle-orm';
import type { RecurrentTask } from '../types';
import { db } from '../db';
import { recurrentTasks, tasks } from '../db/schema';
import { exclusionsOffSchedule } from '../utils';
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
