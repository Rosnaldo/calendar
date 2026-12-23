import React from 'react';
import type { AnyTask, Client, Employee, RecurrentTask, Task, TaskHistory, Team, TeamDayEmployeesHistory, ToastLog } from '../types';
import { clientOfTask } from '../lib/clientSnapshot';
import { INITIAL_TEAMS, INITIAL_TEAM_DAY_EMPLOYEES } from '../utils';
import { dateConfig } from '../config/dateConfig';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description: string;
}

export type TeamMembersByDate = Record<string, Record<string, string[]>>;

export function getInitialTeamMembersMapping(): TeamMembersByDate {
  const mapping: TeamMembersByDate = {};
  INITIAL_TEAM_DAY_EMPLOYEES.forEach((item) => {
    let dateStr = '';
    if (typeof item.date === 'string') {
      dateStr = item.date;
    } else if (item.date instanceof Date) {
      dateStr = item.date.toISOString().split('T')[0];
    }

    if (!dateStr) return;

    mapping[dateStr] = {};

    // Initialize all teams as empty
    INITIAL_TEAMS.forEach((t) => {
      mapping[dateStr][t.id] = [];
    });

    // Map teams from item.teams
    item.teams.forEach((tDay) => {
      const teamObj = INITIAL_TEAMS.find((team) => team.slug === tDay.slug);
      if (teamObj) {
        mapping[dateStr][teamObj.id] = tDay.employees.map((e) => e.id);
      }
    });
  });

  // Fallback if empty
  if (Object.keys(mapping).length === 0) {
    mapping[dateConfig.getDefaultDate()] = {
      'team-1': [],
      'team-2': [],
      'team-3': [],
      'team-4': [],
      'team-5': [],
      'team-6': [],
      'team-7': [],
      'team-8': [],
      'team-9': [],
      'team-10': [],
    };
  }
  return mapping;
}

export interface TeamMembersSource {
  /** Whether a date is in a closed month (its roster is in history). */
  isDateClosed: (date: string) => boolean;
  teams: Team[];
  teamDayEmployeesHistory: TeamDayEmployeesHistory[];
  teamMembersByDate: TeamMembersByDate;
}

/**
 * Who is in a team on a date. A day of a closed month shows only its frozen roster
 * (team_day_employees_history): a live roster left behind does not count, and such
 * a day without history has empty teams.
 */
export function resolveTeamMembersForDate(
  date: string,
  teamId: string,
  { isDateClosed, teams, teamDayEmployeesHistory, teamMembersByDate }: TeamMembersSource
): string[] {
  if (isDateClosed(date)) {
    const slug = teams.find((t) => t.id === teamId)?.slug;
    const historyRecord = teamDayEmployeesHistory.find((h) => h.date === date);
    const teamInHistory = historyRecord?.teams.find((t) => t.slug === slug);
    return teamInHistory?.employees.map((e) => e.id) ?? [];
  }
  return teamMembersByDate[date]?.[teamId] ?? [];
}

/**
 * Who works on a live task: the employees chosen for it (one-off and
 * substitution tasks) or, without a choice, its whole team on that day.
 */
export function employeesOnTask(task: AnyTask, teamMemberIds: string[], employees: Employee[]): Employee[] {
  if (!task.teamId) return [];
  if (!(task as RecurrentTask).isRecurrent && task.employees?.length) return task.employees;
  return teamMemberIds.flatMap((id) => employees.find((e) => e.id === id) ?? []);
}

export function resolveTaskName(t: Partial<Task | TaskHistory> | null, clients: Client[]): string {
  if (!t) return 'Limpeza de Residência';
  const clientObj = clientOfTask(t, clients);
  return clientObj ? clientObj.name : 'Agendamento de Residência';
}

export function pushToast(
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>,
  setToastLogs: React.Dispatch<React.SetStateAction<ToastLog[]>>,
  type: ToastMessage['type'],
  title: string,
  description: string
) {
  const id = Math.random().toString(36).substr(2, 9);
  const newToast: ToastMessage = { id, type, title, description };
  setToasts((prev) => [...prev, newToast]);

  const newLog: ToastLog = {
    id: `log-${Math.random().toString(36).substr(2, 9)}`,
    type: (type === 'warning' ? 'info' : type) as ToastLog['type'],
    title,
    description,
    timestamp: new Date().toISOString(),
  };
  setToastLogs((prev) => [newLog, ...prev]);

  setTimeout(() => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, 6000);
}
