import { create } from 'zustand';
import { TaskHistory } from '../types';
import { apiSend } from '../lib/api';
import { registerCollection, resourceSaver, text } from './sync';
import { clientSnapshot } from '../lib/clientSnapshot';

export interface HistoricalTaskStoreState {
  historicalTasks: TaskHistory[];

  setHistoricalTasks: (
    tasksOrUpdater: TaskHistory[] | ((prev: TaskHistory[]) => TaskHistory[])
  ) => void;
  createHistoricalTask: (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ) => TaskHistory;
  addHistoricalTask: (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ) => TaskHistory;
  editHistoricalTask: (
    id: string,
    updated: Partial<TaskHistory>
  ) => TaskHistory | null;
  updateHistoricalTask: (
    id: string,
    updated: Partial<TaskHistory>
  ) => TaskHistory | null;
  deleteHistoricalTask: (id: string) => void;
}

export const useHistoricalTaskStore = create<HistoricalTaskStoreState>((set, get) => {
  const createImpl = (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ): TaskHistory => {
    const newTask: TaskHistory = {
      ...taskData,
      id:
        taskData.id ||
        `hist-${taskData.date || 'task'}-${Math.random().toString(36).substring(2, 7)}`,
      employees: Array.isArray(taskData.employees) ? taskData.employees : [],
    };

    set((state) => {
      const current = Array.isArray(state.historicalTasks) ? state.historicalTasks : [];
      const updated = [...current, newTask];
      return { historicalTasks: updated };
    });

    return newTask;
  };

  const editImpl = (
    id: string,
    updated: Partial<TaskHistory>
  ): TaskHistory | null => {
    const current = Array.isArray(get().historicalTasks) ? get().historicalTasks : [];
    const existing = current.find((t) => t.id === id);
    if (!existing) return null;

    const updatedTask: TaskHistory = {
      ...existing,
      ...updated,
      id: existing.id,
    };

    set((state) => {
      const list = Array.isArray(state.historicalTasks) ? state.historicalTasks : [];
      const next = list.map((t) => (t.id === id ? updatedTask : t));
      return { historicalTasks: next };
    });

    return updatedTask;
  };

  return {
    historicalTasks: [],

    setHistoricalTasks: (tasksOrUpdater) =>
      set((state) => {
        const current = Array.isArray(state.historicalTasks) ? state.historicalTasks : [];
        const next =
          typeof tasksOrUpdater === 'function' ? tasksOrUpdater(current) : tasksOrUpdater;
        const safeNext = Array.isArray(next) ? next : [];
        return { historicalTasks: safeNext };
      }),

    createHistoricalTask: createImpl,
    addHistoricalTask: createImpl,
    editHistoricalTask: editImpl,
    updateHistoricalTask: editImpl,

    deleteHistoricalTask: (id) =>
      set((state) => {
        const current = Array.isArray(state.historicalTasks) ? state.historicalTasks : [];
        const next = current.filter((t) => t.id !== id);
        return { historicalTasks: next };
      }),
  };
});

export default useHistoricalTaskStore;

registerCollection<TaskHistory>({
  name: 'task-history',
  order: 3,
  items: () => useHistoricalTaskStore.getState().historicalTasks,
  key: (t) => t.id,
  payload: (t) => ({
    id: t.id,
    teamId: t.teamId ?? null,
    // Copy of the client, kept as-is like employees.
    client: clientSnapshot(t.client),
    date: t.date,
    startHour: t.startHour,
    duration: t.duration,
    clientNotes: text(t.clientNotes),
    isSubstitutionTask: !!t.isSubstitutionTask,
    recurrentTaskId: t.recurrentTaskId ?? null,
    originalDate: t.originalDate ?? null,
    isRecurrent: !!t.isRecurrent,
    recurrenceType: t.recurrenceType ?? null,
    // Snapshot of who worked that day, kept as-is.
    employees: (t.employees ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      ...(e.email ? { email: e.email } : {}),
      ...(e.phone ? { phone: e.phone } : {}),
    })),
  }),
  save: resourceSaver('/api/task-history', apiSend),
  remove: (id) => apiSend('DELETE', `/api/task-history/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useHistoricalTaskStore.subscribe((state, prev) => {
      if (state.historicalTasks !== prev.historicalTasks) onChange();
    }),
});
