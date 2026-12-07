import { create } from 'zustand';
import { Team } from '../types';
import { INITIAL_TEAMS } from '../utils';
import { apiSend } from '../lib/api';
import { registerCollection, resourceSaver } from './sync';

interface TeamStoreState {
  teams: Team[];

  // Actions
  setTeams: (teams: Team[]) => void;
}

export const useTeamStore = create<TeamStoreState>((set) => {
  return {
    teams: INITIAL_TEAMS,

    setTeams: (teams) => set(() => {
      const validTeams = (!teams || teams.length === 0) ? INITIAL_TEAMS : teams;
      return { teams: validTeams };
    }),
  };
});

const toSlug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'equipe';

registerCollection<Team & { position: number }>({
  name: 'teams',
  order: 0,
  // The position in the list is the display order saved on the server.
  items: () => useTeamStore.getState().teams.map((t, position) => ({ ...t, position })),
  key: (t) => t.id,
  payload: (t) => ({ id: t.id, name: t.name.trim(), slug: t.slug || toSlug(t.name), position: t.position }),
  save: resourceSaver('/api/teams', apiSend),
  remove: (id) => apiSend('DELETE', `/api/teams/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useTeamStore.subscribe((state, prev) => {
      if (state.teams !== prev.teams) onChange();
    }),
});
