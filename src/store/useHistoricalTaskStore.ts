import { create } from 'zustand';
import { TaskHistory } from '../types';

/**
 * Tasks of the days of closed months, loaded from the API. Only shown: the
 * frontend does not edit history (a month goes to history when it is closed,
 * on the server: POST /api/closed-months).
 */
export interface HistoricalTaskStoreState {
  historicalTasks: TaskHistory[];
  /** Replaces everything (load from the server). */
  setHistoricalTasks: (tasks: TaskHistory[]) => void;
}

export const useHistoricalTaskStore = create<HistoricalTaskStoreState>((set) => ({
  historicalTasks: [],
  setHistoricalTasks: (tasks) => set({ historicalTasks: Array.isArray(tasks) ? tasks : [] }),
}));

export default useHistoricalTaskStore;
