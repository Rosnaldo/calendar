import 'server-only';
import { inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { taskEmployees, taskHistory, tasks } from '../db/schema';
import { planDayClosing } from '../lib/dayClosing';
import type { Client, RecurrentTask, Task, Team } from '../types';
import {
  clientRepo,
  deleteDay,
  recordDay,
  recurrentTaskRepo,
  taskHistoryRepo,
  taskRepo,
  teamRepo,
  teamDayEmployeesHistoryRepo,
  teamDayEmployeesRepo,
} from './repositories';

export interface CloseDayResult {
  date: string;
  /** False when the day already had its history (only leftovers were handled). */
  closedNow: boolean;
  historyTasks: number;
  deletedTasks: number;
  deletedRoster: boolean;
}

/**
 * Moves `date` (the day before today) to history: its one-off tasks,
 * recurrent-task occurrences and roster. The live one-off tasks and roster of
 * that day are deleted. Running it again does nothing.
 */
export async function closeDay(date: string): Promise<CloseDayResult> {
  return db.transaction(async (tx) => {
    // Serializes concurrent runs for the same day (e.g. a retried cron).
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`close-day:${date}`}))`);

    const [dayTasks, recurrent, teams, rosters, closedRosters, closedTasks, clients] = await Promise.all([
      taskRepo.list({ date }),
      recurrentTaskRepo.list({}),
      teamRepo.list(),
      teamDayEmployeesRepo.list({ date }),
      teamDayEmployeesHistoryRepo.list({ date }),
      taskHistoryRepo.list({ date }),
      clientRepo.list(),
    ]);

    const alreadyClosed = closedRosters.length > 0 || closedTasks.length > 0;
    const plan = planDayClosing({
      date,
      tasks: dayTasks as unknown as Task[],
      recurrentTasks: recurrent as unknown as RecurrentTask[],
      teams: teams as unknown as Team[],
      roster: rosters[0],
      clients: clients as unknown as Client[],
      // Same rule as the browser: anything in history means the day was closed.
      alreadyClosed,
    });

    if (plan.history.length) {
      await tx
        .insert(taskHistory)
        .values(
          plan.history.map((h) => ({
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
    if (plan.teamsHistory) {
      await recordDay(tx, plan.teamsHistory);
    }
    if (plan.taskIds.length) {
      await tx.delete(taskEmployees).where(inArray(taskEmployees.taskId, plan.taskIds));
      await tx.delete(tasks).where(inArray(tasks.id, plan.taskIds));
    }
    if (plan.deleteRoster) {
      await deleteDay(tx, date);
    }

    return {
      date,
      closedNow: !alreadyClosed,
      historyTasks: plan.history.length,
      deletedTasks: plan.taskIds.length,
      deletedRoster: plan.deleteRoster,
    };
  });
}
