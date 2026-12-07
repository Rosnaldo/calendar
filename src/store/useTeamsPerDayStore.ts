import { create } from 'zustand';
import type { TeamMembersByDate } from '../context/appHelpers';
import { apiSend } from '../lib/api';
import type { Team, TeamsPerDay } from '../types';
import { registerCollection } from './sync';
import { useEmployeeStore } from './useEmployeeStore';
import { useTeamStore } from './useTeamStore';

/** Employee ids of each team on one date: teamId → employee ids. */
export type DayMembers = Record<string, string[]>;

/**
 * Roster of each team per date (date → teamId → employee ids).
 * Changes made through these actions are saved to /api/teams-per-day by the
 * sync engine (see registerCollection below).
 */
interface TeamsPerDayStoreState {
  teamMembersByDate: TeamMembersByDate;

  /** Creates the roster of a date. Returns false (and changes nothing) if the date already has one. */
  createTeamsPerDay: (date: string, members: DayMembers) => boolean;
  /** Replaces the whole roster of a date, creating it if needed. */
  updateTeamsPerDay: (date: string, members: DayMembers) => void;
  /** Sets the employees of one team on one date, keeping the other teams of that date. */
  setTeamMembers: (date: string, teamId: string, employeeIds: string[]) => void;
  /** Removes the roster of a date. */
  deleteTeamsPerDay: (date: string) => void;
  /** Takes an employee out of every roster (e.g. after deleting the employee). */
  removeEmployeeFromRosters: (employeeId: string) => void;
  /** Replaces everything (initial load from the server, reset). */
  replaceAllTeamsPerDay: (map: TeamMembersByDate) => void;
}

export const useTeamsPerDayStore = create<TeamsPerDayStoreState>((set, get) => ({
  teamMembersByDate: {},

  createTeamsPerDay: (date, members) => {
    if (get().teamMembersByDate[date]) return false;
    set((s) => ({ teamMembersByDate: { ...s.teamMembersByDate, [date]: { ...members } } }));
    return true;
  },

  updateTeamsPerDay: (date, members) =>
    set((s) => ({ teamMembersByDate: { ...s.teamMembersByDate, [date]: { ...members } } })),

  setTeamMembers: (date, teamId, employeeIds) =>
    set((s) => ({
      teamMembersByDate: {
        ...s.teamMembersByDate,
        [date]: { ...(s.teamMembersByDate[date] ?? {}), [teamId]: [...employeeIds] },
      },
    })),

  deleteTeamsPerDay: (date) =>
    set((s) => {
      if (!(date in s.teamMembersByDate)) return s;
      const { [date]: _removed, ...rest } = s.teamMembersByDate;
      return { teamMembersByDate: rest };
    }),

  removeEmployeeFromRosters: (employeeId) =>
    set((s) => {
      let changed = false;
      const next: TeamMembersByDate = {};
      for (const [date, teams] of Object.entries(s.teamMembersByDate)) {
        next[date] = {};
        for (const [teamId, ids] of Object.entries(teams)) {
          const kept = ids.filter((id) => id !== employeeId);
          if (kept.length !== ids.length) changed = true;
          next[date][teamId] = kept;
        }
      }
      return changed ? { teamMembersByDate: next } : s;
    }),

  replaceAllTeamsPerDay: (map) => set({ teamMembersByDate: map }),
}));

/** API rosters (by team slug) → the store's date → teamId → employeeIds map. */
export function teamMembersByDateFromApi(days: TeamsPerDay[], teams: Team[]): TeamMembersByDate {
  const idBySlug = new Map(teams.map((t) => [t.slug, t.id]));
  const map: TeamMembersByDate = {};
  for (const day of days) {
    const date = String(day.date);
    map[date] = {};
    for (const roster of day.teams) {
      const teamId = idBySlug.get(roster.slug);
      if (teamId) map[date][teamId] = roster.employees.map((e) => e.id);
    }
  }
  return map;
}

type DayRoster = { date: string; members: Record<string, string[]> };

export const dayRosters = (map: TeamMembersByDate): DayRoster[] =>
  Object.entries(map).map(([date, members]) => ({ date, members }));

registerCollection<DayRoster>({
  name: 'teams-per-day',
  order: 3,
  items: () => dayRosters(useTeamsPerDayStore.getState().teamMembersByDate),
  key: (d) => d.date,
  payload: (d) => {
    // Teams in display order; ids of teams/employees that no longer exist are dropped.
    const employeeIds = new Set(useEmployeeStore.getState().employees.map((e) => e.id));
    const teams = useTeamStore
      .getState()
      .teams.filter((t) => d.members[t.id] !== undefined)
      .map((t) => ({
        slug: t.slug,
        employees: d.members[t.id].filter((id) => employeeIds.has(id)).map((id) => ({ id })),
      }));
    return teams.length ? { teams } : null;
  },
  // PUT creates or replaces the whole day.
  save: async (date, payload) => {
    await apiSend('PUT', `/api/teams-per-day/${date}`, payload);
  },
  remove: (date) => apiSend('DELETE', `/api/teams-per-day/${date}`),
  subscribe: (onChange) => {
    const unsubs = [
      useTeamsPerDayStore.subscribe((s, p) => s.teamMembersByDate !== p.teamMembersByDate && onChange()),
      // Slugs and the set of valid employees come from these stores.
      useTeamStore.subscribe((s, p) => s.teams !== p.teams && onChange()),
      useEmployeeStore.subscribe((s, p) => s.employees !== p.employees && onChange()),
    ];
    return () => unsubs.forEach((u) => u());
  },
});
