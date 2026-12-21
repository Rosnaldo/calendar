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
  beforeEach(() => history().replaceAllTeamDayEmployeesHistory([]));

  const teams = [{ slug: 'equipe-1', employees: [{ id: 'e1', name: 'João' }] }];

  it('creates a date only once', () => {
    expect(history().createTeamDayEmployeesHistory({ date: '2026-12-01', teams })).toBe(true);
    expect(history().createTeamDayEmployeesHistory({ date: '2026-12-01', teams: [] })).toBe(false);
    expect(history().teamDayEmployeesHistory).toEqual([{ date: '2026-12-01', teams }]);
  });

  it('updates an existing date in place, or adds it', () => {
    history().createTeamDayEmployeesHistory({ date: '2026-12-01', teams });
    history().createTeamDayEmployeesHistory({ date: '2026-12-02', teams });
    history().updateTeamDayEmployeesHistory('2026-12-01', []);
    history().updateTeamDayEmployeesHistory('2026-12-03', teams);
    expect(history().teamDayEmployeesHistory.map((h) => [h.date, h.teams.length])).toEqual([
      ['2026-12-01', 0],
      ['2026-12-02', 1],
      ['2026-12-03', 1],
    ]);
  });

  it('deletes a date', () => {
    history().createTeamDayEmployeesHistory({ date: '2026-12-01', teams });
    history().deleteTeamDayEmployeesHistory('2026-12-01');
    expect(history().teamDayEmployeesHistory).toEqual([]);
  });
});
