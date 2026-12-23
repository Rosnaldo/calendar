import { useTeamDayEmployeesStore } from './useTeamDayEmployeesStore';
import { useTeamDayEmployeesHistoryStore } from './useTeamDayEmployeesHistoryStore';

const roster = () => useTeamDayEmployeesStore.getState();
const history = () => useTeamDayEmployeesHistoryStore.getState();

describe('useTeamDayEmployeesStore', () => {
  beforeEach(() => roster().replaceAllTeamDayEmployees({}));

  it('creates a date only once', () => {
    expect(roster().createTeamDayEmployees('2026-12-10', { 'team-1': ['e1'] })).toBe(true);
    expect(roster().createTeamDayEmployees('2026-12-10', { 'team-1': ['e2'] })).toBe(false);
    expect(roster().teamMembersByDate['2026-12-10']).toEqual({ 'team-1': ['e1'] });
  });

  it('replaces a whole date, or one team keeping the others', () => {
    roster().updateTeamDayEmployees('2026-12-10', { 'team-1': ['e1'], 'team-2': ['e2'] });
    roster().setTeamMembers('2026-12-10', 'team-2', ['e3']);
    roster().setTeamMembers('2026-12-11', 'team-1', []);
    expect(roster().teamMembersByDate).toEqual({
      '2026-12-10': { 'team-1': ['e1'], 'team-2': ['e3'] },
      '2026-12-11': { 'team-1': [] },
    });
    roster().updateTeamDayEmployees('2026-12-10', { 'team-3': [] });
    expect(roster().teamMembersByDate['2026-12-10']).toEqual({ 'team-3': [] });
  });

  it('deletes a date', () => {
    roster().replaceAllTeamDayEmployees({
      '2026-12-10': { 'team-1': ['e1', 'e2'] },
      '2026-12-11': { 'team-2': ['e2'] },
    });
    roster().deleteTeamDayEmployees('2026-12-11');
    expect(Object.keys(roster().teamMembersByDate)).toEqual(['2026-12-10']);
  });

  it('does not touch the state when nothing changes', () => {
    roster().replaceAllTeamDayEmployees({ '2026-12-10': { 'team-1': ['e1'] } });
    const before = roster().teamMembersByDate;
    roster().deleteTeamDayEmployees('2030-01-01');
    expect(roster().teamMembersByDate).toBe(before);
  });
});

describe('useTeamDayEmployeesHistoryStore', () => {
  it('only holds what was loaded', () => {
    const entries = [{ date: '2026-12-01', teams: [{ slug: 'equipe-1', employees: [{ id: 'e1', name: 'João' }] }] }];
    history().replaceAllTeamDayEmployeesHistory(entries);
    expect(history().teamDayEmployeesHistory).toBe(entries);
  });
});
