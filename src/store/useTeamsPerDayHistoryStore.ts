import { create } from 'zustand';
import { apiSend } from '../lib/api';
import type { TeamsPerDayHistory } from '../types';
import { registerCollection } from './sync';

/**
 * Frozen rosters of concluded days. Changes made through these actions are
 * saved to /api/teams-per-day-history by the sync engine (see registerCollection below).
 */
interface TeamsPerDayHistoryStoreState {
  teamsPerDayHistory: TeamsPerDayHistory[];

  /** Records the roster of a date. Returns false (and changes nothing) if the date already has one. */
  createTeamsPerDayHistory: (entry: TeamsPerDayHistory) => boolean;
  /** Creates or replaces the roster recorded for a date. */
  updateTeamsPerDayHistory: (date: string, teams: TeamsPerDayHistory['teams']) => void;
  /** Removes the roster recorded for a date. */
  deleteTeamsPerDayHistory: (date: string) => void;
  /** Replaces everything (initial load from the server, reset). */
  replaceAllTeamsPerDayHistory: (entries: TeamsPerDayHistory[]) => void;
}

export const useTeamsPerDayHistoryStore = create<TeamsPerDayHistoryStoreState>((set, get) => ({
  teamsPerDayHistory: [],

  createTeamsPerDayHistory: (entry) => {
    if (get().teamsPerDayHistory.some((h) => h.date === entry.date)) return false;
    set((s) => ({ teamsPerDayHistory: [...s.teamsPerDayHistory, entry] }));
    return true;
  },

  updateTeamsPerDayHistory: (date, teams) =>
    set((s) => {
      const exists = s.teamsPerDayHistory.some((h) => h.date === date);
      return {
        teamsPerDayHistory: exists
          ? s.teamsPerDayHistory.map((h) => (h.date === date ? { date, teams } : h))
          : [...s.teamsPerDayHistory, { date, teams }],
      };
    }),

  deleteTeamsPerDayHistory: (date) =>
    set((s) => {
      const next = s.teamsPerDayHistory.filter((h) => h.date !== date);
      return next.length === s.teamsPerDayHistory.length ? s : { teamsPerDayHistory: next };
    }),

  replaceAllTeamsPerDayHistory: (entries) => set({ teamsPerDayHistory: entries }),
}));

registerCollection<TeamsPerDayHistory>({
  name: 'teams-per-day-history',
  order: 3,
  items: () => useTeamsPerDayHistoryStore.getState().teamsPerDayHistory,
  key: (d) => d.date,
  payload: (d) =>
    d.teams.length
      ? {
          teams: d.teams.map((t) => ({
            slug: t.slug,
            employees: t.employees.map((e) => ({
              id: e.id,
              name: e.name,
              ...(e.email ? { email: e.email } : {}),
              ...(e.phone ? { phone: e.phone } : {}),
            })),
          })),
        }
      : null,
  // PUT creates or replaces the whole day.
  save: async (date, payload) => {
    await apiSend('PUT', `/api/teams-per-day-history/${date}`, payload);
  },
  remove: (date) => apiSend('DELETE', `/api/teams-per-day-history/${date}`),
  subscribe: (onChange) =>
    useTeamsPerDayHistoryStore.subscribe((s, p) => {
      if (s.teamsPerDayHistory !== p.teamsPerDayHistory) onChange();
    }),
});
