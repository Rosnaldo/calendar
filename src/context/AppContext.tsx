import React, { createContext, useContext, useState, useEffect } from 'react';
import { Task, Team, Client, Employee, ExclusionRule, ToastLog, RecurrentTask, TaskHistory, TeamDayEmployeesHistory, AnyTask } from '../types';
import { useTaskStore } from '../store/useTaskStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useTeamStore } from '../store/useTeamStore';
import { useClientStore } from '../store/useClientStore';
import { useAppDayStore } from '../store/useAppDayStore';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { useTeamDayEmployeesStore } from '../store/useTeamDayEmployeesStore';
import { useTeamDayEmployeesHistoryStore } from '../store/useTeamDayEmployeesHistoryStore';
import { INITIAL_TEAMS, isTaskOnDate } from '../utils';
import { dateConfig } from '../config/dateConfig';
import {
  ToastMessage,
  TeamMembersByDate,
  getInitialTeamMembersMapping,
  resolveTeamMembersForDate,
  resolveTaskName,
  employeesOnTask,
  pushToast,
} from './appHelpers';

export type { ToastMessage } from './appHelpers';

interface AppContextType {
  // Core States
  tasks: AnyTask[];
  setTasks: React.Dispatch<React.SetStateAction<AnyTask[]>>;
  teams: Team[];
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  exceptRecurrentTasks: ExclusionRule[];
  setExceptRecurrentTasks: React.Dispatch<React.SetStateAction<ExclusionRule[]>>;
  historicalTasks: TaskHistory[];
  setHistoricalTasks: React.Dispatch<React.SetStateAction<TaskHistory[]>>;
  teamDayEmployeesHistory: TeamDayEmployeesHistory[];
  concludedDays: string[];
  setConcludedDays: React.Dispatch<React.SetStateAction<string[]>>;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  toasts: ToastMessage[];
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
  toastLogs: ToastLog[];
  setToastLogs: React.Dispatch<React.SetStateAction<ToastLog[]>>;

  // Search & auxiliary states
  clientSearchQuery: string;
  setClientSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  employeeSearchQuery: string;
  setEmployeeSearchQuery: React.Dispatch<React.SetStateAction<string>>;

  logSearchQuery: string;
  setLogSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  logFilterLevel: 'all' | 'error' | 'info' | 'success';
  setLogFilterLevel: React.Dispatch<React.SetStateAction<'all' | 'error' | 'info' | 'success'>>;

  // Actions & Helpers
  getTeamMembersForDate: (date: string, teamId: string) => string[];
  handleSaveTeamMembersForDate: (date: string, teamId: string, employeeIds: string[]) => void;
  addToast: (type: ToastMessage['type'], title: string, description: string) => void;
  removeToast: (id: string) => void;
  navigateDay: (direction: 'prev' | 'next') => void;
  getTaskName: (t: Partial<Task> | null) => string;
  setToday: () => void;

  // Computed & Dates
  TODAY_DATE: string;
  setTodayDate: React.Dispatch<React.SetStateAction<string>>;
  isDayConcluded: boolean;
  isPastDay: boolean;
  filteredTasksForDay: AnyTask[];
  mainHourLabels: number[];
  getDayTotalValue: () => number;
  teamMembersByDate: TeamMembersByDate;
  resetTeamMembersByDate: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

type Exclusion = ExclusionRule & { recurrentTaskId: string };

/** All exclusions of the recurrent tasks, tagged with their task id. */
function exclusionsOf(recurrentTasks: RecurrentTask[]): Exclusion[] {
  return recurrentTasks.flatMap((r) =>
    (r.exceptions?.exclusions ?? []).map((e) => ({ id: e.id, date: e.date, recurrentTaskId: r.id })),
  );
}

/** Writes a flat exclusion list back into each recurrent task (unchanged tasks keep their identity). */
function withExclusions(recurrentTasks: RecurrentTask[], list: ExclusionRule[]): RecurrentTask[] {
  const byTask = new Map<string, ExclusionRule[]>();
  for (const e of list as Exclusion[]) {
    if (!e.recurrentTaskId) continue;
    byTask.set(e.recurrentTaskId, [...(byTask.get(e.recurrentTaskId) ?? []), { id: e.id, date: e.date }]);
  }
  return recurrentTasks.map((r) => {
    const next = byTask.get(r.id) ?? [];
    const current = r.exceptions?.exclusions ?? [];
    const same =
      next.length === current.length && next.every((e, i) => e.id === current[i].id && e.date === current[i].date);
    return same ? r : { ...r, exceptions: { ...r.exceptions, exclusions: next } };
  });
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  // Starts as the real date; DataLoader moves it past days already concluded.
  const [todayDate, setTodayDate] = useState<string>(() => dateConfig.getDefaultDate());

  const TODAY_DATE = todayDate;

  // Rosters per date and their frozen history live in stores that save to the API.
  const teamMembersByDate = useTeamDayEmployeesStore((state) => state.teamMembersByDate);
  const setTeamMembers = useTeamDayEmployeesStore((state) => state.setTeamMembers);
  const replaceAllTeamDayEmployees = useTeamDayEmployeesStore((state) => state.replaceAllTeamDayEmployees);
  const teamDayEmployeesHistory = useTeamDayEmployeesHistoryStore((state) => state.teamDayEmployeesHistory);
  const updateTeamDayEmployeesHistory = useTeamDayEmployeesHistoryStore((state) => state.updateTeamDayEmployeesHistory);
  const replaceAllTeamDayEmployeesHistory = useTeamDayEmployeesHistoryStore((state) => state.replaceAllTeamDayEmployeesHistory);

  // Moved getTeamMembersForDate, handleSaveTeamMembersForDate, resetTeamMembersByDate downstream to avoid Temporal Dead Zone (TDZ)

  // 1. Core States
  const storeTasks = useTaskStore((state) => state.tasks);
  const storeRecurrentTasks = useTaskStore((state) => state.recurrentTasks);
  const setStoreTasks = useTaskStore((state) => state.setTasks);
  const setStoreRecurrentTasks = useTaskStore((state) => state.setRecurrentTasks);

  const tasks = React.useMemo<AnyTask[]>(() => [...storeTasks, ...storeRecurrentTasks], [storeTasks, storeRecurrentTasks]);

  // Updaters receive the store's current tasks, not this render's copy, so
  // several setTasks calls in one handler build on each other.
  const setTasks = (action: React.SetStateAction<AnyTask[]>) => {
    const { tasks: currentTasks, recurrentTasks: currentRecurrent } = useTaskStore.getState();
    const current: AnyTask[] = [...currentTasks, ...currentRecurrent];
    const nextTasks = typeof action === 'function' ? (action as (prev: AnyTask[]) => AnyTask[])(current) : action;
    const standard = nextTasks.filter(t => !(t as RecurrentTask).isRecurrent) as Task[];
    const recurrent = nextTasks.filter(t => (t as RecurrentTask).isRecurrent) as RecurrentTask[];
    setStoreTasks(standard);
    setStoreRecurrentTasks(recurrent);
  };

  // 1. Core States from Zustand
  const teams = useTeamStore((state) => state.teams);
  const setTeams = (action: React.SetStateAction<Team[]>) => {
    const nextTeams = typeof action === 'function' ? (action as (prev: Team[]) => Team[])(teams) : action;
    useTeamStore.getState().setTeams(nextTeams);
  };

  const clients = useClientStore((state) => state.clients);
  const setClients = (action: React.SetStateAction<Client[]>) => {
    const nextClients = typeof action === 'function' ? (action as (prev: Client[]) => Client[])(clients) : action;
    useClientStore.getState().setClients(nextClients);
  };

  const employees = useEmployeeStore((state) => state.employees);
  const setEmployees = (action: React.SetStateAction<Employee[]>) => {
    const nextEmployees = typeof action === 'function' ? (action as (prev: Employee[]) => Employee[])(employees) : action;
    useEmployeeStore.getState().setEmployees(nextEmployees);
  };

  // Occurrences removed from a recurrence ("excluir só esta ocorrência") are
  // stored in each recurrent task's exceptions.exclusions, which is saved to
  // the API with the task. This list is a flattened view of them.
  const exceptRecurrentTasks = React.useMemo(
    () => exclusionsOf(storeRecurrentTasks),
    [storeRecurrentTasks],
  );
  const setExceptRecurrentTasks: React.Dispatch<React.SetStateAction<ExclusionRule[]>> = (action) => {
    const recurrent = useTaskStore.getState().recurrentTasks;
    const next = typeof action === 'function' ? action(exclusionsOf(recurrent)) : action;
    setStoreRecurrentTasks(withExclusions(recurrent, next));
  };

  const historicalTasks = useHistoricalTaskStore((state) => state.historicalTasks);
  const setHistoricalTasks: React.Dispatch<React.SetStateAction<TaskHistory[]>> = (action) => {
    useHistoricalTaskStore.getState().setHistoricalTasks(action);
  };

  // Filled by DataLoader from the server history (every concluded day has one).
  const [concludedDays, setConcludedDays] = useState<string[]>([]);

  const selectedDate = useAppDayStore((state) => state.selectedDate);
  const setSelectedDate = useAppDayStore((state) => state.setSelectedDate);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [toastLogs, setToastLogs] = useState<ToastLog[]>([]);

  // Search & auxiliary states from Zustand
  const clientSearchQuery = useClientStore((state) => state.clientSearchQuery);
  const setClientSearchQuery = (query: React.SetStateAction<string>) => {
    const next = typeof query === 'function' ? (query as (prev: string) => string)(clientSearchQuery) : query;
    useClientStore.getState().setClientSearchQuery(next);
  };

  const employeeSearchQuery = useEmployeeStore((state) => state.employeeSearchQuery);
  const setEmployeeSearchQuery = (query: React.SetStateAction<string>) => {
    const next = typeof query === 'function' ? (query as (prev: string) => string)(employeeSearchQuery) : query;
    useEmployeeStore.getState().setEmployeeSearchQuery(next);
  };

  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [logFilterLevel, setLogFilterLevel] = useState<'all' | 'error' | 'info' | 'success'>('all');

  // Computed Values
  const isDayConcluded = concludedDays.includes(selectedDate);
  const isPastDay = selectedDate < TODAY_DATE;

  const mainHourLabels = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

  // Filters tasks matching relevant date
  const filteredTasksForDay = React.useMemo(() => {
    let dayTasks: AnyTask[] = [];
    if (isDayConcluded || isPastDay) {
      dayTasks = historicalTasks.filter((t) => t.date === selectedDate);
    } else {
      dayTasks = tasks.filter((t) => isTaskOnDate(t, selectedDate, exceptRecurrentTasks));
    }

    const getEmpIdsForTeamAndDate = (date: string, teamId: string): string[] => {
      if (date < TODAY_DATE) {
        const historyRecord = teamDayEmployeesHistory.find((h) => h.date === date);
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
      return [];
    };

    return dayTasks.map(t => {
      if (!t.teamId) return { ...t, employees: [] };
      if ((isDayConcluded || isPastDay) && Array.isArray(t.employees)) {
        return { ...t, employees: t.employees };
      }
      const empIds = getEmpIdsForTeamAndDate(selectedDate, t.teamId);
      const emps = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      return {
        ...t,
        employees: emps
      };
    });
  }, [tasks, historicalTasks, selectedDate, isPastDay, isDayConcluded, exceptRecurrentTasks, employees, teamMembersByDate, teamDayEmployeesHistory, teams]);

  // Auto-conclude/freeze past days implicitly when viewed or loaded
  useEffect(() => {
    if (isPastDay && !concludedDays.includes(selectedDate)) {
      // Already frozen before (history exists): only mark it, never rebuild it
      // from the live tasks, which would overwrite the saved history.
      const alreadyRecorded =
        teamDayEmployeesHistory.some((h) => h.date === selectedDate) ||
        historicalTasks.some((t) => t.date === selectedDate);
      if (alreadyRecorded) {
        setConcludedDays((prev) => (prev.includes(selectedDate) ? prev : [...prev, selectedDate]));
        return;
      }

      const liveTasksForDay = tasks.filter((t) => isTaskOnDate(t, selectedDate, exceptRecurrentTasks));
      const flatHistorical: TaskHistory[] = liveTasksForDay.map(t => {
        const histId = `hist-${t.id}-${selectedDate}-${Math.random().toString(36).substr(2, 5)}`;
        const rTask = t as any;
        return {
          ...t,
          id: histId,
          date: selectedDate,
          isRecurrent: !!rTask.isRecurrent,
          recurrenceType: rTask.recurrenceType || undefined,
          employees: employeesOnTask(t, teamMembersByDate[selectedDate]?.[t.teamId ?? ''] ?? [], employees),
        } as TaskHistory;
      });

      setHistoricalTasks(prev => {
        const filtered = prev.filter(t => t.date !== selectedDate);
        return [...filtered, ...flatHistorical];
      });

      // Remove single-day tasks for selectedDate from active tasks store
      setTasks(prev => prev.filter(t => (t as RecurrentTask).isRecurrent || t.date !== selectedDate));

      // Capture TeamDayEmployees configuration as history
      const teamsList = teams.map(t => {
        const empIds = teamMembersByDate[selectedDate]?.[t.id] || [];
        const emps = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
        return {
          slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-'),
          employees: emps
        };
      });
      updateTeamDayEmployeesHistory(selectedDate, teamsList);

      setConcludedDays(prev => {
        if (!prev.includes(selectedDate)) {
          return [...prev, selectedDate];
        }
        return prev;
      });
    }
  }, [selectedDate, isPastDay, concludedDays, tasks, exceptRecurrentTasks, teams, employees, teamMembersByDate, teamDayEmployeesHistory, historicalTasks]);

  // Helper Toast Notifications
  const addToast = (type: ToastMessage['type'], title: string, description: string) =>
    pushToast(setToasts, setToastLogs, type, title, description);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const getTaskName = (t: Partial<Task> | null) => resolveTaskName(t, clients);

  const setToday = () => {
    setSelectedDate(todayDate);
  };

  const navigateDay = (direction: 'prev' | 'next') => {
    const d = new Date(selectedDate + 'T12:00:00');
    if (direction === 'prev') {
      d.setDate(d.getDate() - 1);
    } else {
      d.setDate(d.getDate() + 1);
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const getDayTotalValue = () => {
    return filteredTasksForDay.reduce((acc, task) => {
      // Calculate cleaning rate: standard is $40 per 30 minutes ($80/hr)
      const baseValue = task.duration * 80;
      return acc + baseValue;
    }, 0);
  };

  const getTeamMembersForDate = (date: string, teamId: string): string[] =>
    resolveTeamMembersForDate(date, teamId, { todayDate: TODAY_DATE, teams, teamDayEmployeesHistory, teamMembersByDate });

  const handleSaveTeamMembersForDate = (date: string, teamId: string, employeeIds: string[]) => {
    if (date < TODAY_DATE) {
      addToast('error', 'Dia Bloqueado', 'Não é possível editar a escala de uma data passada.');
      return;
    }
    setTeamMembers(date, teamId, employeeIds);
  };

  const resetTeamMembersByDate = () => {
    replaceAllTeamDayEmployees(getInitialTeamMembersMapping());
    replaceAllTeamDayEmployeesHistory([]);
  };

  return (
    <AppContext.Provider
      value={{
        tasks,
        setTasks,
        teams: (!teams || teams.length === 0) ? INITIAL_TEAMS : teams,
        setTeams,
        clients,
        setClients,
        employees,
        setEmployees,
        exceptRecurrentTasks,
        setExceptRecurrentTasks,
        historicalTasks,
        setHistoricalTasks,
        teamDayEmployeesHistory,
        concludedDays,
        setConcludedDays,
        selectedDate,
        setSelectedDate,
        toasts,
        setToasts,
        toastLogs,
        setToastLogs,

        clientSearchQuery,
        setClientSearchQuery,

        employeeSearchQuery,
        setEmployeeSearchQuery,

        logSearchQuery,
        setLogSearchQuery,
        logFilterLevel,
        setLogFilterLevel,

        getTeamMembersForDate,
        handleSaveTeamMembersForDate,
        addToast,
        removeToast,
        navigateDay,
        getTaskName,
        setToday,

        TODAY_DATE,
        setTodayDate,
        isDayConcluded,
        isPastDay,
        filteredTasksForDay,
        mainHourLabels,
        getDayTotalValue,
        teamMembersByDate,
        resetTeamMembersByDate,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
