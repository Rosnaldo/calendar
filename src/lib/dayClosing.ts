/**
 * Closing a day: turning its tasks, recurrent-task occurrences and roster
 * into frozen history. Pure functions, used by closeDay (src/server/closeDay.ts).
 */
import type { Client, Employee, RecurrentTask, Task, TaskHistory, Team, TeamDayEmployees, TeamDayEmployeesHistory } from '../types';
import { findClientSnapshot } from './clientSnapshot';
import { isTaskOnDate } from '../utils';

/** YYYY-MM-DD of `now` as seen in `timeZone`. */
export function dayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The day before `date` (YYYY-MM-DD). */
export function previousDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export interface DayClosingInput {
  date: string;
  /** One-off tasks (including substitution tasks). */
  tasks: Task[];
  recurrentTasks: RecurrentTask[];
  teams: Team[];
  /** Roster of `date`, if any team has one. */
  roster?: TeamDayEmployees;
  /** Live clients: history keeps a copy of each task's client. */
  clients?: Client[];
}

export interface DayClosing {
  history: TaskHistory[];
  teamsHistory: TeamDayEmployeesHistory['teams'];
  /** One-off tasks of the day, removed from the live tasks once archived. */
  closedTaskIds: string[];
}

/**
 * History for `date`: every task occurring that day, with the employees the
 * calendar shows (the ones chosen for a one-off or substitution task; otherwise
 * its team's roster for that day), and the roster of every team.
 */
export function buildDayClosing({ date, tasks, recurrentTasks, teams, roster, clients = [] }: DayClosingInput): DayClosing {
  const slugOf = new Map(teams.map((t) => [t.id, t.slug]));
  const rosterBySlug = new Map((roster?.teams ?? []).map((t) => [t.slug, t.employees]));

  const employeesFor = (teamId: string | null, own: Employee[] = []): Employee[] => {
    if (!teamId) return [];
    return own.length ? own : (rosterBySlug.get(slugOf.get(teamId) ?? '') ?? []);
  };

  // An exclusion of a recurrent task also cancels that day's substitution task.
  const exclusions = recurrentTasks.flatMap((r) =>
    (r.exceptions?.exclusions ?? []).map((e) => ({ ...e, recurrentTaskId: r.id })),
  );
  const oneOff = tasks.filter((t) => isTaskOnDate(t, date, exclusions));
  const occurrences = recurrentTasks.filter((t) => isTaskOnDate(t, date));

  const history: TaskHistory[] = [
    ...oneOff.map((t) => ({
      id: `hist-${t.id}-${date}`,
      teamId: t.teamId,
      client: findClientSnapshot(t.clientId, clients),
      date,
      startHour: t.startHour,
      duration: t.duration,
      clientNotes: t.clientNotes,
      isSubstitutionTask: t.isSubstitutionTask,
      recurrentTaskId: t.recurrentTaskId,
      originalDate: t.originalDate,
      isRecurrent: false,
      employees: employeesFor(t.teamId, t.employees),
    })),
    ...occurrences.map((t) => ({
      id: `hist-${t.id}-${date}`,
      teamId: t.teamId,
      client: findClientSnapshot(t.clientId, clients),
      date,
      startHour: t.startHour,
      duration: t.duration,
      clientNotes: t.clientNotes,
      recurrentTaskId: t.id,
      isRecurrent: true,
      recurrenceType: t.recurrenceType,
      employees: employeesFor(t.teamId),
    })),
  ];

  const teamsHistory = teams.map((t) => ({ slug: t.slug, employees: rosterBySlug.get(t.slug) ?? [] }));

  return { history, teamsHistory, closedTaskIds: oneOff.map((t) => t.id) };
}

export interface PlanDayClosingInput {
  /** The day to close: the one right before today. */
  date: string;
  /** Live one-off tasks of `date`. */
  tasks: Task[];
  recurrentTasks: RecurrentTask[];
  teams: Team[];
  /** Live roster of `date`, if any. */
  roster?: TeamDayEmployees;
  /** Live clients: history keeps a copy of each task's client. */
  clients?: Client[];
  /** The day already has something in history: its recurrent occurrences were archived before. */
  alreadyClosed: boolean;
}

export interface PlannedDayClosing {
  history: TaskHistory[];
  /**
   * Roster to record in history; null when there is nothing to record (a day
   * already closed with no live roster left). Rows already recorded are kept.
   */
  teamsHistory: TeamDayEmployeesHistory | null;
  /** Live one-off tasks to delete once archived. */
  taskIds: string[];
  /** Whether the live roster of the day is deleted once archived. */
  deleteRoster: boolean;
}

/**
 * Plans the closing of one day: its one-off tasks, recurrent occurrences and
 * roster go to history, and the live one-off tasks and roster are deleted.
 * On a day already closed, only what is left live (tasks or roster added
 * later) is archived, so a live roster is never deleted without being recorded,
 * and running it again plans nothing.
 */
export function planDayClosing({ date, tasks, recurrentTasks, teams, roster, clients, alreadyClosed }: PlanDayClosingInput): PlannedDayClosing {
  const day = buildDayClosing({
    date,
    tasks,
    recurrentTasks: alreadyClosed ? [] : recurrentTasks,
    teams,
    roster,
    clients,
  });
  return {
    history: day.history,
    teamsHistory: alreadyClosed && !roster ? null : { date, teams: day.teamsHistory },
    taskIds: day.closedTaskIds,
    deleteRoster: !!roster,
  };
}
