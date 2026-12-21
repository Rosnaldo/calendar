'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Loader2, AlertTriangle, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useSession } from '../lib/session';
import { dateConfig } from '../config/dateConfig';
import {
  queryKeys,
  useClientsQuery,
  useEmployeesQuery,
  useRecurrentTasksQuery,
  useTaskHistoryQuery,
  useTasksQuery,
  useTeamDayEmployeesHistoryQuery,
  useTeamDayEmployeesQuery,
  useTeamsQuery,
} from '../queries';
import { hasPendingChanges, setBaseline, startSync, stopSync, type SyncFailure } from '../store/sync';
import { useClientStore } from '../store/useClientStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { useTaskStore } from '../store/useTaskStore';
import { useTeamStore } from '../store/useTeamStore';
import { dayRosters, teamMembersByDateFromApi, useTeamDayEmployeesStore } from '../store/useTeamDayEmployeesStore';
import { useTeamDayEmployeesHistoryStore } from '../store/useTeamDayEmployeesHistoryStore';
import type {
  Client,
  Employee,
  RecurrentTask,
  Task,
  TaskHistory,
  Team,
  TeamDayEmployees,
  TeamDayEmployeesHistory,
} from '../types';

interface ServerData {
  teams: Team[];
  clients: Client[];
  employees: Employee[];
  tasks: Task[];
  recurrentTasks: RecurrentTask[];
  taskHistory: TaskHistory[];
  teamDayEmployees: TeamDayEmployees[];
  teamDayEmployeesHistory: TeamDayEmployeesHistory[];
}

/** Session state of the app (AppContext) that is derived from the server data. */
interface AppState {
  setConcludedDays: (days: string[]) => void;
  setTodayDate: (date: string) => void;
}

/** First date from `from` on that is not concluded: the working "today". */
function firstOpenDay(from: string, concluded: Set<string>): string {
  const d = new Date(`${from}T12:00:00`);
  const fmt = () =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  while (concluded.has(fmt())) d.setDate(d.getDate() + 1);
  return fmt();
}

/**
 * Puts the server data in the stores and records it as the server state, so
 * only later changes are sent back.
 */
function hydrate(data: ServerData, app: AppState) {
  useTeamStore.getState().setTeams(data.teams);
  useClientStore.getState().setClients(data.clients);
  useEmployeeStore.getState().setEmployees(data.employees);
  useTaskStore.getState().setTasks(data.tasks);
  useHistoricalTaskStore.getState().setHistoricalTasks(data.taskHistory);
  useTaskStore.getState().setRecurrentTasks(data.recurrentTasks);

  const members = teamMembersByDateFromApi(data.teamDayEmployees, data.teams);
  useTeamDayEmployeesStore.getState().replaceAllTeamDayEmployees(members);
  useTeamDayEmployeesHistoryStore.getState().replaceAllTeamDayEmployeesHistory(data.teamDayEmployeesHistory);

  // Concluded days have a frozen roster, frozen tasks or both.
  const concluded = new Set([
    ...data.teamDayEmployeesHistory.map((h) => h.date),
    ...data.taskHistory.map((t) => t.date),
  ]);
  app.setConcludedDays([...concluded].sort());
  app.setTodayDate(firstOpenDay(dateConfig.getDefaultDate(), concluded));

  setBaseline('teams', data.teams.map((t, position) => ({ ...t, position })));
  setBaseline('clients', data.clients);
  setBaseline('employees', data.employees);
  setBaseline('tasks', data.tasks);
  setBaseline('recurrent-tasks', data.recurrentTasks);
  setBaseline('task-history', data.taskHistory);
  setBaseline('team-day-employees', dayRosters(members));
  setBaseline('team-day-employees-history', data.teamDayEmployeesHistory);
}

/**
 * Per sync collection: the query that lists it, and how to put a fresh server
 * response in the store (recording it as the server state).
 */
const refetchers: Record<string, { key: readonly unknown[]; apply: (data: any) => void }> = {
  teams: {
    key: queryKeys.teams,
    apply: (data: Team[]) => {
      useTeamStore.getState().setTeams(data);
      setBaseline('teams', data.map((t, position) => ({ ...t, position })));
    },
  },
  clients: {
    key: queryKeys.clients,
    apply: (data: Client[]) => {
      useClientStore.getState().setClients(data);
      setBaseline('clients', data);
    },
  },
  employees: {
    key: queryKeys.employees,
    apply: (data: Employee[]) => {
      useEmployeeStore.getState().setEmployees(data);
      setBaseline('employees', data);
    },
  },
  tasks: {
    key: queryKeys.tasks(),
    apply: (data: Task[]) => {
      useTaskStore.getState().setTasks(data);
      setBaseline('tasks', data);
    },
  },
  'recurrent-tasks': {
    key: queryKeys.recurrentTasks(),
    apply: (data: RecurrentTask[]) => {
      useTaskStore.getState().setRecurrentTasks(data);
      setBaseline('recurrent-tasks', data);
    },
  },
  'task-history': {
    key: queryKeys.taskHistory(),
    apply: (data: TaskHistory[]) => {
      useHistoricalTaskStore.getState().setHistoricalTasks(data);
      setBaseline('task-history', data);
    },
  },
  'team-day-employees': {
    key: queryKeys.teamDayEmployees(),
    apply: (data: TeamDayEmployees[]) => {
      const members = teamMembersByDateFromApi(data, useTeamStore.getState().teams);
      useTeamDayEmployeesStore.getState().replaceAllTeamDayEmployees(members);
      setBaseline('team-day-employees', dayRosters(members));
    },
  },
  'team-day-employees-history': {
    key: queryKeys.teamDayEmployeesHistory(),
    apply: (data: TeamDayEmployeesHistory[]) => {
      useTeamDayEmployeesHistoryStore.getState().replaceAllTeamDayEmployeesHistory(data);
      setBaseline('team-day-employees-history', data);
    },
  },
};

/**
 * Refetches the queries of the collections just saved and puts the server's
 * answer in the stores, unless the user changed that collection meanwhile
 * (those changes win; their own save triggers another refetch).
 */
async function refetchCollections(queryClient: QueryClient, names: string[]) {
  await Promise.all(
    names.map(async (name) => {
      const refetcher = refetchers[name];
      if (!refetcher) return;
      await queryClient.invalidateQueries({ queryKey: refetcher.key, exact: true });
      const state = queryClient.getQueryState(refetcher.key);
      if (state?.status !== 'success' || state.fetchStatus !== 'idle') return;
      if (hasPendingChanges(name)) return;
      refetcher.apply(state.data);
    }),
  );
}

/** Query results, in the order the queries are declared, as ServerData. */
const toServerData = (d: unknown[]): ServerData => ({
  teams: d[0] as Team[],
  clients: d[1] as Client[],
  employees: d[2] as Employee[],
  tasks: d[3] as Task[],
  recurrentTasks: d[4] as RecurrentTask[],
  taskHistory: d[5] as TaskHistory[],
  teamDayEmployees: d[6] as TeamDayEmployees[],
  teamDayEmployeesHistory: d[7] as TeamDayEmployeesHistory[],
});

const failureMessage = (failures: SyncFailure[]) => {
  const first = failures[0].error;
  const reason = first instanceof Error ? first.message : String(first);
  return failures.length === 1 ? reason : `${reason} (e mais ${failures.length - 1} alteração(ões))`;
};

/**
 * Loads every entity from the API into the stores, then keeps the server in
 * sync with them. Renders the page only after the first load, so nothing (e.g.
 * the auto-close of past days) runs on empty data.
 */
export default function DataLoader({ children }: { children: React.ReactNode }) {
  const teams = useTeamsQuery();
  const clients = useClientsQuery();
  const employees = useEmployeesQuery();
  const tasks = useTasksQuery();
  const recurrentTasks = useRecurrentTasksQuery();
  const taskHistory = useTaskHistoryQuery();
  const teamDayEmployees = useTeamDayEmployeesQuery();
  const teamDayEmployeesHistory = useTeamDayEmployeesHistoryQuery();
  // Order matters: see toServerData.
  const queries = [teams, clients, employees, tasks, recurrentTasks, taskHistory, teamDayEmployees, teamDayEmployeesHistory];

  const queryClient = useQueryClient();
  const { addToast, setConcludedDays, setTodayDate } = useApp();
  const app: AppState = { setConcludedDays, setTodayDate };
  const [ready, setReady] = useState(false);
  const loggedIn = useSession((s) => s.loggedIn);

  // Latest values for the callbacks the sync engine keeps.
  const latest = useRef({ addToast, queries, app });
  latest.current = { addToast, queries, app };

  const syncWithServer = useCallback(() => {
    startSync({
      onSynced: (names) => void refetchCollections(queryClient, names),
      onFailure: (failures) => {
        latest.current.addToast(
          'error',
          'Alteração não salva',
          `${failureMessage(failures)}. Os dados foram recarregados do servidor.`,
        );
        // Reload everything so the screen shows what the server actually has.
        stopSync();
        void Promise.all(latest.current.queries.map((q) => q.refetch())).then((results) => {
          if (results.every((r) => r.isSuccess)) {
            hydrate(toServerData(results.map((r) => r.data)), latest.current.app);
          }
          syncWithServer();
        });
      },
    });
  }, [queryClient]);

  const allLoaded = loggedIn !== undefined && queries.every((q) => q.isSuccess);

  useEffect(() => {
    if (ready || !allLoaded) return;
    hydrate(toServerData(queries.map((q) => q.data)), app);
    setReady(true);
  });

  // Sync runs while the data is loaded, for logged-in users only: what changes in
  // a visitor's stores (e.g. the auto-close of past days) stays in the browser. Tied to an effect (not started once)
  // so it restarts with the current handlers after a remount or Fast Refresh.
  useEffect(() => {
    if (!ready || !loggedIn) return;
    syncWithServer();
    return () => stopSync();
  }, [ready, loggedIn, syncWithServer]);

  const failed = queries.filter((q) => q.isError);
  if (!ready && failed.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center" role="alert">
        <AlertTriangle className="text-rose-500" size={28} />
        <p className="text-sm font-semibold text-slate-800">Não foi possível carregar os dados.</p>
        <p className="text-xs text-slate-500 max-w-md">{failed[0].error?.message}</p>
        <button
          onClick={() => failed.forEach((q) => q.refetch())}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition cursor-pointer"
        >
          <RotateCcw size={14} />
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" aria-busy="true">
        <Loader2 className="animate-spin" size={18} />
        Carregando dados…
      </div>
    );
  }

  return <>{children}</>;
}
