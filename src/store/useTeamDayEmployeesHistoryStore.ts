import { create } from 'zustand';
import type { TeamDayEmployeesHistory } from '../types';

/**
 * Frozen rosters of the days of closed months, loaded from the API. Only shown:
 * the frontend does not edit history.
 */
interface TeamDayEmployeesHistoryStoreState {
  teamDayEmployeesHistory: TeamDayEmployeesHistory[];
  /** Replaces everything (load from the server). */
  replaceAllTeamDayEmployeesHistory: (entries: TeamDayEmployeesHistory[]) => void;
}

export const useTeamDayEmployeesHistoryStore = create<TeamDayEmployeesHistoryStoreState>((set) => ({
  teamDayEmployeesHistory: [],
  replaceAllTeamDayEmployeesHistory: (entries) => set({ teamDayEmployeesHistory: entries }),
}));
