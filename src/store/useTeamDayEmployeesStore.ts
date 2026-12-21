import { create } from 'zustand';
import type { TeamMembersByDate } from '../context/appHelpers';
import { apiSend } from '../lib/api';
import type { Team, TeamDayEmployees } from '../types';
import { registerCollection } from './sync';
import { useEmployeeStore } from './useEmployeeStore';
import { useTeamStore } from './useTeamStore';

/** Employee ids of each team on one date: teamId → employee ids. */
export type DayMembers = Record<string, string[]>;

/**
 * Roster of each team per date (date → teamId → employee ids).
 * Changes made through these actions are saved to /api/team-day-employees by the
 * sync engine (see registerCollection below).
 */
interface TeamDayEmployeesStoreState {
  teamMembersByDate: TeamMembersByDate;

  /** Creates the roster of a date. Returns false (and changes nothing) if the date already has one. */
  createTeamDayEmployees: (date: string, members: DayMembers) => boolean;
  /** Replaces the whole roster of a date, creating it if needed. */
  updateTeamDayEmployees: (date: string, members: DayMembers) => void;
  /** Sets the employees of one team on one date, keeping the other teams of that date. */
  setTeamMembers: (date: string, teamId: string, employeeIds: string[]) => void;
  /** Removes the roster of a date. */
  deleteTeamDayEmployees: (date: string) => void;
  /** Replaces everything (initial load from the server, reset). */
  replaceAllTeamDayEmployees: (map: TeamMembersByDate) => void;
}

export const useTeamDayEmployeesStore = create<TeamDayEmployeesStoreState>((set, get) => ({
  teamMembersByDate: {},

  createTeamDayEmployees: (date, members) => {
    if (get().teamMembersByDate[date]) return false;
    set((s) => ({ teamMembersByDate: { ...s.teamMembersByDate, [date]: { ...members } } }));
    return true;
  },

  updateTeamDayEmployees: (date, members) =>
    set((s) => ({ teamMembersByDate: { ...s.teamMembersByDate, [date]: { ...members } } })),

  setTeamMembers: (date, teamId, employeeIds) =>
    set((s) => ({
      teamMembersByDate: {
        ...s.teamMembersByDate,
        [date]: { ...(s.teamMembersByDate[date] ?? {}), [teamId]: [...employeeIds] },
      },
    })),

  deleteTeamDayEmployees: (date) =>
    set((s) => {
      if (!(date in s.teamMembersByDate)) return s;
      const { [date]: _removed, ...rest } = s.teamMembersByDate;
      return { teamMembersByDate: rest };
    }),

  replaceAllTeamDayEmployees: (map) => set({ teamMembersByDate: map }),
}));

/** API rosters (by team slug) → the store's date → teamId → employeeIds map. */
export function teamMembersByDateFromApi(days: TeamDayEmployees[], teams: Team[]): TeamMembersByDate {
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
  name: 'team-day-employees',
  order: 3,
  items: () => dayRosters(useTeamDayEmployeesStore.getState().teamMembersByDate),
  key: (d) => d.date,
  payload: (d) => {
    // Teams in display order; ids of teams/employees that no longer exist are dropped,
    // and so are empty teams, which the server does not store.
    const employeeIds = new Set(useEmployeeStore.getState().employees.map((e) => e.id));
    const teams = useTeamStore
      .getState()
      .teams.filter((t) => d.members[t.id] !== undefined)
      .map((t) => ({
        slug: t.slug,
        employees: d.members[t.id].filter((id) => employeeIds.has(id)).map((id) => ({ id })),
      }))
      .filter((t) => t.employees.length);
    return teams.length ? { teams } : null;
  },
  // PUT creates or replaces the whole day.
  save: async (date, payload) => {
    await apiSend('PUT', `/api/team-day-employees/${date}`, payload);
  },
  remove: (date) => apiSend('DELETE', `/api/team-day-employees/${date}`),
  subscribe: (onChange) => {
    const unsubs = [
      useTeamDayEmployeesStore.subscribe((s, p) => s.teamMembersByDate !== p.teamMembersByDate && onChange()),
      // Slugs and the set of valid employees come from these stores.
      useTeamStore.subscribe((s, p) => s.teams !== p.teams && onChange()),
      useEmployeeStore.subscribe((s, p) => s.employees !== p.employees && onChange()),
    ];
    return () => unsubs.forEach((u) => u());
  },
});
