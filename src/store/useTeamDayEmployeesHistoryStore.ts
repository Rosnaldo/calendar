import { create } from 'zustand';
import { apiSend } from '../lib/api';
import type { TeamDayEmployeesHistory } from '../types';
import { registerCollection } from './sync';

/**
 * Frozen rosters of concluded days. Changes made through these actions are
 * saved to /api/team-day-employees-history by the sync engine (see registerCollection below).
 */
interface TeamDayEmployeesHistoryStoreState {
  teamDayEmployeesHistory: TeamDayEmployeesHistory[];

  /** Records the roster of a date. Returns false (and changes nothing) if the date already has one. */
  createTeamDayEmployeesHistory: (entry: TeamDayEmployeesHistory) => boolean;
  /** Creates or replaces the roster recorded for a date. */
  updateTeamDayEmployeesHistory: (date: string, teams: TeamDayEmployeesHistory['teams']) => void;
  /** Removes the roster recorded for a date. */
  deleteTeamDayEmployeesHistory: (date: string) => void;
  /** Replaces everything (initial load from the server, reset). */
  replaceAllTeamDayEmployeesHistory: (entries: TeamDayEmployeesHistory[]) => void;
}

export const useTeamDayEmployeesHistoryStore = create<TeamDayEmployeesHistoryStoreState>((set, get) => ({
  teamDayEmployeesHistory: [],

  createTeamDayEmployeesHistory: (entry) => {
    if (get().teamDayEmployeesHistory.some((h) => h.date === entry.date)) return false;
    set((s) => ({ teamDayEmployeesHistory: [...s.teamDayEmployeesHistory, entry] }));
    return true;
  },

  updateTeamDayEmployeesHistory: (date, teams) =>
    set((s) => {
      const exists = s.teamDayEmployeesHistory.some((h) => h.date === date);
      return {
        teamDayEmployeesHistory: exists
          ? s.teamDayEmployeesHistory.map((h) => (h.date === date ? { date, teams } : h))
          : [...s.teamDayEmployeesHistory, { date, teams }],
      };
    }),

  deleteTeamDayEmployeesHistory: (date) =>
    set((s) => {
      const next = s.teamDayEmployeesHistory.filter((h) => h.date !== date);
      return next.length === s.teamDayEmployeesHistory.length ? s : { teamDayEmployeesHistory: next };
    }),

  replaceAllTeamDayEmployeesHistory: (entries) => set({ teamDayEmployeesHistory: entries }),
}));

registerCollection<TeamDayEmployeesHistory>({
  name: 'team-day-employees-history',
  order: 3,
  items: () => useTeamDayEmployeesHistoryStore.getState().teamDayEmployeesHistory,
  key: (d) => d.date,
  payload: (d) => {
    // The server does not store empty teams.
    const teams = d.teams
      .filter((t) => t.employees.length)
      .map((t) => ({
        slug: t.slug,
        employees: t.employees.map((e) => ({
          id: e.id,
          name: e.name,
          ...(e.email ? { email: e.email } : {}),
          ...(e.phone ? { phone: e.phone } : {}),
        })),
      }));
    return teams.length ? { teams } : null;
  },
  // PUT creates or replaces the whole day.
  save: async (date, payload) => {
    await apiSend('PUT', `/api/team-day-employees-history/${date}`, payload);
  },
  remove: (date) => apiSend('DELETE', `/api/team-day-employees-history/${date}`),
  subscribe: (onChange) =>
    useTeamDayEmployeesHistoryStore.subscribe((s, p) => {
      if (s.teamDayEmployeesHistory !== p.teamDayEmployeesHistory) onChange();
    }),
});
