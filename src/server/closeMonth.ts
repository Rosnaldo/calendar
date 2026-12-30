import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import {
  closedMonths,
  recurrentTaskEmployees,
  recurrentTasks,
  taskEmployees,
  taskHistory,
  tasks,
} from '../db/schema';
import {
  formatMonth,
  listOpenMonths,
  monthDays,
  monthKey,
  recurrenceAfterMonth,
  toClosedMonth,
} from '../lib/closedMonths';
import { planDayClosing } from '../lib/dayClosing';
import { recurrenceStart } from '../utils';
import type { Client, ClosedMonth, RecurrentTask, Task, Team } from '../types';
import { businessToday } from './businessDay';
import { HttpError } from './http';
import {
  clientRepo,
  closedMonthKeys,
  deleteDay,
  recordDay,
  recurrentTaskRepo,
  taskHistoryRepo,
  taskRepo,
  teamDayEmployeesHistoryRepo,
  teamDayEmployeesRepo,
  teamRepo,
} from './repositories';

export interface CloseMonthResult {
  closedMonth: ClosedMonth;
  /** Tasks recorded in history: one-off tasks and recurrence occurrences. */
  historyTasks: number;
  /** Live one-off tasks deleted once recorded. */
  deletedTasks: number;
  /** Days whose live roster was recorded and deleted. */
  rosterDays: number;
  /** Recurrences that start again after the month. */
  movedRecurrences: number;
  /** Recurrences with no occurrence left after the month, deleted. */
  deletedRecurrences: number;
}

/**
 * Closes a month: every day of it goes to history (its one-off tasks, the
 * occurrences of its recurrences and its rosters), the live one-off tasks and
 * rosters of those days are deleted, and each recurrence starts again at its
 * first occurrence after the month (or is deleted, with none left). Then the
 * month is recorded as closed, so it holds only history.
 *
 * Months are closed in order: only the oldest open month, and only once it
 * has ended (never the current month or a future one).
 */
export async function closeMonth(year: string, month: string): Promise<CloseMonthResult> {
  const key = `${year}-${month}`;
  const { first, last, days } = monthDays(key);

  return db.transaction(async (tx) => {
    // One closing at a time.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('close-month'))`);

    const closed = await closedMonthKeys(tx);
    if (closed.has(key)) throw new HttpError(409, `O mês de ${formatMonth(key)} já está fechado`);

    const [liveRows, recurrentRows, teams, rosters, history, rosterHistory, clients] = await Promise.all([
      taskRepo.list({}),
      recurrentTaskRepo.list({}),
      teamRepo.list(),
      teamDayEmployeesRepo.list({ from: first, to: last }),
      taskHistoryRepo.list({ from: first, to: last }),
      teamDayEmployeesHistoryRepo.list({ from: first, to: last }),
      clientRepo.list(),
    ]);

    const liveTasks = liveRows as unknown as Task[];
    const recurrent = recurrentRows as unknown as RecurrentTask[];

    const currentMonth = monthKey(businessToday());
    if (key > currentMonth) throw new HttpError(400, `O mês de ${formatMonth(key)} ainda não começou`);
    if (key === currentMonth) {
      throw new HttpError(400, `O mês de ${formatMonth(key)} ainda não terminou: só meses passados podem ser fechados`);
    }
    const open = listOpenMonths({
      closed,
      liveDates: [...liveTasks.map((t) => t.date), ...recurrent.map(recurrenceStart)],
      currentMonth,
    });
    if (open[0] && open[0] < key) {
      throw new HttpError(409, `Feche antes o mês de ${formatMonth(open[0])}: os meses são fechados em ordem`);
    }

    // ---- Every day of the month to history --------------------------------
    const monthTasks = liveTasks.filter((t) => t.date >= first && t.date <= last);
    const historyRows = [];
    const recordedRosters = [];
    const taskIds: string[] = [];
    const rosterDates: string[] = [];
    for (const date of days) {
      const plan = planDayClosing({
        date,
        tasks: monthTasks.filter((t) => t.date === date),
        recurrentTasks: recurrent,
        teams: teams as unknown as Team[],
        roster: rosters.find((r) => r.date === date),
        clients: clients as unknown as Client[],
        // Anything already in history means the day was archived before (data from
        // before closed months existed): only what is left live is added.
        alreadyClosed: history.some((h) => h.date === date) || rosterHistory.some((h) => h.date === date),
      });
      historyRows.push(...plan.history);
      if (plan.teamsHistory) recordedRosters.push(plan.teamsHistory);
      taskIds.push(...plan.taskIds);
      if (plan.deleteRoster) rosterDates.push(date);
    }

    if (historyRows.length) {
      const CHUNK = 500;
      for (let i = 0; i < historyRows.length; i += CHUNK) {
        await tx
          .insert(taskHistory)
          .values(
            historyRows.slice(i, i + CHUNK).map((h) => ({
              id: h.id,
              teamId: h.teamId,
              client: h.client ?? null,
              date: h.date,
              startHour: h.startHour,
              duration: h.duration,
              clientNotes: h.clientNotes ?? null,
              isSubstitutionTask: h.isSubstitutionTask ?? false,
              recurrentTaskId: h.recurrentTaskId ?? null,
              originalDate: h.originalDate ?? null,
              isRecurrent: h.isRecurrent ?? false,
              recurrenceType: h.recurrenceType ?? null,
              employees: h.employees,
            })),
          )
          .onConflictDoNothing();
      }
    }
    for (const roster of recordedRosters) await recordDay(tx, roster);
    if (taskIds.length) {
      await tx.delete(taskEmployees).where(inArray(taskEmployees.taskId, taskIds));
      await tx.delete(tasks).where(inArray(tasks.id, taskIds));
    }
    for (const date of rosterDates) await deleteDay(tx, date);

    // ---- Recurrences start again after the month --------------------------
    let movedRecurrences = 0;
    const endedIds: string[] = [];
    for (const r of recurrent) {
      if (recurrenceStart(r) > last) continue;
      const after = recurrenceAfterMonth(r, key);
      if (!after) {
        endedIds.push(r.id);
        continue;
      }
      await tx
        .update(recurrentTasks)
        .set({ startFrom: after.startFrom, exceptions: after.exceptions ?? null })
        .where(eq(recurrentTasks.id, r.id));
      movedRecurrences++;
    }
    if (endedIds.length) {
      // Substitution tasks left after the month go with their recurrence.
      const leftovers = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(inArray(tasks.recurrentTaskId, endedIds), eq(tasks.isSubstitutionTask, true)));
      const leftoverIds = leftovers.map((t) => t.id);
      if (leftoverIds.length) {
        await tx.delete(taskEmployees).where(inArray(taskEmployees.taskId, leftoverIds));
        await tx.delete(tasks).where(inArray(tasks.id, leftoverIds));
      }
      await tx.delete(recurrentTaskEmployees).where(inArray(recurrentTaskEmployees.recurrentTaskId, endedIds));
      await tx.delete(recurrentTasks).where(inArray(recurrentTasks.id, endedIds));
    }

    const closedMonth = toClosedMonth(key);
    await tx.insert(closedMonths).values(closedMonth);

    return {
      closedMonth,
      historyTasks: historyRows.length,
      deletedTasks: taskIds.length,
      rosterDays: rosterDates.length,
      movedRecurrences,
      deletedRecurrences: endedIds.length,
    };
  });
}
