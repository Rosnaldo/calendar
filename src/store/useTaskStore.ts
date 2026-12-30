import { create } from 'zustand';
import { Task, RecurrentTask, AnyTask } from '../types';
import { INITIAL_TASKS } from '../utils';
import { apiSend } from '../lib/api';
import { previousDay } from '../lib/dayClosing';
import { registerCollection, resourceSaver, text } from './sync';

// Initial tasks from mocks
const getInitialTasks = (): { tasks: Task[]; recurrentTasks: RecurrentTask[] } => {
  const loadedTasks = [...INITIAL_TASKS] as AnyTask[];

  // Filter out tasks without clientId or with 'none' (matching current AppContext.tsx logic)
  const validTasks = loadedTasks.filter(t => t.clientId && t.clientId !== 'none');

  const tasks = validTasks.filter(t => !(t as RecurrentTask).isRecurrent) as Task[];
  const recurrentTasks = validTasks.filter(t => (t as RecurrentTask).isRecurrent) as RecurrentTask[];

  return { tasks, recurrentTasks };
};

const initial = getInitialTasks();

interface TaskStoreState {
  tasks: Task[];
  recurrentTasks: RecurrentTask[];
  
  // Tasks CRUD Actions
  setTasks: (tasks: Task[]) => void;
  addTask: (task: Task) => void;
  updateTask: (id: string, updated: Partial<Task>) => void;
  deleteTask: (id: string) => void;

  // Recurrent Tasks CRUD Actions
  setRecurrentTasks: (recurrentTasks: RecurrentTask[]) => void;
  addRecurrentTask: (recurrentTask: RecurrentTask) => void;
  updateRecurrentTask: (id: string, updated: Partial<RecurrentTask>) => void;
  /**
   * "Deletes" a recurrence from `date` on: it is never removed, only ended the day before
   * (saved as an update), so the days before it stay as they were.
   */
  deleteRecurrentTask: (id: string, date: string) => void;
}

export const useTaskStore = create<TaskStoreState>((set) => ({
  tasks: initial.tasks,
  recurrentTasks: initial.recurrentTasks,

  setTasks: (tasks) => set(() => ({ tasks })),

  addTask: (task) => set((state) => {
    const updated = [...state.tasks, task];
    return { tasks: updated };
  }),

  updateTask: (id, updated) => set((state) => {
    const updatedTasks = state.tasks.map((t) => (t.id === id ? { ...t, ...updated } : t));
    return { tasks: updatedTasks };
  }),

  deleteTask: (id) => set((state) => {
    const updatedTasks = state.tasks.filter((t) => t.id !== id);
    return { tasks: updatedTasks };
  }),

  setRecurrentTasks: (recurrentTasks) => set(() => ({ recurrentTasks })),

  addRecurrentTask: (recurrentTask) => set((state) => {
    const updated = [...state.recurrentTasks, recurrentTask];
    return { recurrentTasks: updated };
  }),

  updateRecurrentTask: (id, updated) => set((state) => {
    const updatedRecurrent = state.recurrentTasks.map((t) => (t.id === id ? { ...t, ...updated } : t));
    return { recurrentTasks: updatedRecurrent };
  }),

  deleteRecurrentTask: (id, date) => set((state) => {
    const r = state.recurrentTasks.find((t) => t.id === id);
    if (!r) return {};
    const end = recurrenceEndBefore(r, date);
    return {
      recurrentTasks: state.recurrentTasks.map((t) => (t.id === id ? endRecurrence(t, end) : t)),
      // Its substitutions after the end go with their tasks.
      tasks: state.tasks.filter(
        (t) => !(t.isSubstitutionTask && t.recurrentTaskId === id && (t.originalDate ?? t.date) > end),
      ),
    };
  }),
}));

/** The day before `date`, or the recurrence's own earlier end: an end is never moved later. */
export function recurrenceEndBefore(r: RecurrentTask, date: string): string {
  const dayBefore = previousDay(date);
  const currentEnd = r.endAt || r.validUntil;
  return currentEnd && currentEnd < dayBefore ? currentEnd : dayBefore;
}

/** `r` ending on `end`, without its exclusions and substitutions after it. */
function endRecurrence(r: RecurrentTask, end: string): RecurrentTask {
  return {
    ...r,
    endAt: end,
    validUntil: end,
    exceptions: r.exceptions && {
      substitutions: (r.exceptions.substitutions ?? []).filter((s) => s.date <= end),
      exclusions: (r.exceptions.exclusions ?? []).filter((e) => e.date <= end),
    },
  };
}

/** Fields shared by single and recurrent tasks, in the API's format. */
const taskBasePayload = (t: Task | RecurrentTask) => ({
  id: t.id,
  teamId: t.teamId ?? null,
  clientId: t.clientId && t.clientId !== 'none' ? t.clientId : null,
  date: t.date,
  startHour: t.startHour,
  duration: t.duration,
  clientNotes: text(t.clientNotes),
  employees: (t.employees ?? []).map((e) => ({ id: e.id })),
});

registerCollection<Task>({
  name: 'tasks',
  order: 2,
  items: () => useTaskStore.getState().tasks,
  key: (t) => t.id,
  payload: (t) => ({
    ...taskBasePayload(t),
    isSubstitutionTask: !!t.isSubstitutionTask,
    recurrentTaskId: t.recurrentTaskId ?? null,
    originalDate: t.originalDate ?? null,
  }),
  save: resourceSaver('/api/tasks', apiSend),
  remove: (id) => apiSend('DELETE', `/api/tasks/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useTaskStore.subscribe((state, prev) => {
      if (state.tasks !== prev.tasks) onChange();
    }),
});

registerCollection<RecurrentTask>({
  name: 'recurrent-tasks',
  // Before tasks: substitution tasks reference their recurrent task.
  order: 1,
  items: () => useTaskStore.getState().recurrentTasks,
  key: (t) => t.id,
  payload: (t) => ({
    ...taskBasePayload(t),
    recurrenceType: t.recurrenceType ?? null,
    recurrenceWeekdays: t.recurrenceWeekdays ?? null,
    completedDates: t.completedDates ?? null,
    validUntil: t.validUntil ?? null,
    startFrom: t.startFrom ?? null,
    endAt: t.endAt ?? null,
    exceptions: t.exceptions
      ? {
          substitutions: (t.exceptions.substitutions ?? []).map((s) => ({
            id: s.id,
            ...(s.taskId ? { taskId: s.taskId } : {}),
            date: s.date,
          })),
          exclusions: (t.exceptions.exclusions ?? []).map((e) => ({ id: e.id, date: e.date })),
        }
      : null,
  }),
  save: resourceSaver('/api/recurrent-tasks', apiSend),
  remove: (id) => apiSend('DELETE', `/api/recurrent-tasks/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useTaskStore.subscribe((state, prev) => {
      if (state.recurrentTasks !== prev.recurrentTasks) onChange();
    }),
});
