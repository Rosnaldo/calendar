'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../lib/api';
import type {
  Client,
  Employee,
  RecurrentTask,
  Task,
  TaskHistory,
  Team,
  TeamsPerDay,
  TeamsPerDayHistory,
} from '../types';

/** Optional filters accepted by the date-based endpoints. */
export type DateRange = { date?: string; from?: string; to?: string; teamId?: string };

/** Query keys, one namespace per entity, so mutations can invalidate them later. */
export const queryKeys = {
  teams: ['teams'] as const,
  clients: ['clients'] as const,
  employees: ['employees'] as const,
  tasks: (range: DateRange = {}) => ['tasks', range] as const,
  recurrentTasks: (teamId?: string) => ['recurrent-tasks', { teamId }] as const,
  taskHistory: (range: DateRange = {}) => ['task-history', range] as const,
  teamsPerDay: (range: DateRange = {}) => ['teams-per-day', range] as const,
  teamsPerDayHistory: (range: DateRange = {}) => ['teams-per-day-history', range] as const,
};

export const useTeamsQuery = () =>
  useQuery({
    queryKey: queryKeys.teams,
    queryFn: ({ signal }) => apiGet<Team[]>('/api/teams', undefined, signal),
  });

export const useClientsQuery = () =>
  useQuery({
    queryKey: queryKeys.clients,
    queryFn: ({ signal }) => apiGet<Client[]>('/api/clients', undefined, signal),
  });

export const useEmployeesQuery = () =>
  useQuery({
    queryKey: queryKeys.employees,
    queryFn: ({ signal }) => apiGet<Employee[]>('/api/employees', undefined, signal),
  });

export const useTasksQuery = (range: DateRange = {}) =>
  useQuery({
    queryKey: queryKeys.tasks(range),
    queryFn: ({ signal }) => apiGet<Task[]>('/api/tasks', range, signal),
  });

export const useRecurrentTasksQuery = (teamId?: string) =>
  useQuery({
    queryKey: queryKeys.recurrentTasks(teamId),
    queryFn: ({ signal }) => apiGet<RecurrentTask[]>('/api/recurrent-tasks', { teamId }, signal),
  });

export const useTaskHistoryQuery = (range: DateRange = {}) =>
  useQuery({
    queryKey: queryKeys.taskHistory(range),
    queryFn: ({ signal }) => apiGet<TaskHistory[]>('/api/task-history', range, signal),
  });

export const useTeamsPerDayQuery = (range: DateRange = {}) =>
  useQuery({
    queryKey: queryKeys.teamsPerDay(range),
    queryFn: ({ signal }) => apiGet<TeamsPerDay[]>('/api/teams-per-day', range, signal),
  });

export const useTeamsPerDayHistoryQuery = (range: DateRange = {}) =>
  useQuery({
    queryKey: queryKeys.teamsPerDayHistory(range),
    queryFn: ({ signal }) => apiGet<TeamsPerDayHistory[]>('/api/teams-per-day-history', range, signal),
  });
