import React from 'react';
import { Client, Task, Team, TeamsPerDayHistory, ToastLog } from '../types';
import { INITIAL_TEAMS, INITIAL_TEAMS_PER_DAY } from '../utils';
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
  INITIAL_TEAMS_PER_DAY.forEach((item) => {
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
  todayDate: string;
  teams: Team[];
  teamsPerDayHistory: TeamsPerDayHistory[];
  teamMembersByDate: TeamMembersByDate;
}

export function resolveTeamMembersForDate(
  date: string,
  teamId: string,
  { todayDate, teams, teamsPerDayHistory, teamMembersByDate }: TeamMembersSource
): string[] {
  if (date < todayDate) {
    const historyRecord = teamsPerDayHistory.find((h) => h.date === date);
    if (historyRecord) {
      const teamInHistory = historyRecord.teams.find((t) => {
        const origTeam = teams.find((ot) => ot.id === teamId);
        return t.slug === origTeam?.slug;
      });
      if (teamInHistory) {
        return teamInHistory.employees.map((e) => e.id);
      }
    }
  }
  if (teamMembersByDate[date] && teamMembersByDate[date][teamId] !== undefined) {
    return teamMembersByDate[date][teamId];
  }
  if (teamMembersByDate[todayDate] && teamMembersByDate[todayDate][teamId] !== undefined) {
    return teamMembersByDate[todayDate][teamId];
  }
  const initialMapping = getInitialTeamMembersMapping();
  if (initialMapping[date] && initialMapping[date][teamId] !== undefined) {
    return initialMapping[date][teamId];
  }
  if (initialMapping[todayDate] && initialMapping[todayDate][teamId] !== undefined) {
    return initialMapping[todayDate][teamId];
  }
  return [];
}

export function resolveTaskName(t: Partial<Task> | null, clients: Client[]): string {
  if (!t) return 'Limpeza de Residência';
  const clientObj = t.clientId ? clients.find((c) => c.id === t.clientId) : null;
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
