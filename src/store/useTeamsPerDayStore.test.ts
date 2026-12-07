import { useTeamsPerDayStore } from './useTeamsPerDayStore';
import { useTeamsPerDayHistoryStore } from './useTeamsPerDayHistoryStore';

const roster = () => useTeamsPerDayStore.getState();
const history = () => useTeamsPerDayHistoryStore.getState();

describe('useTeamsPerDayStore', () => {
  beforeEach(() => roster().replaceAllTeamsPerDay({}));

  it('creates a date only once', () => {
    expect(roster().createTeamsPerDay('2026-12-10', { 'team-1': ['e1'] })).toBe(true);
    expect(roster().createTeamsPerDay('2026-12-10', { 'team-1': ['e2'] })).toBe(false);
    expect(roster().teamMembersByDate['2026-12-10']).toEqual({ 'team-1': ['e1'] });
  });

  it('replaces a whole date, or one team keeping the others', () => {
    roster().updateTeamsPerDay('2026-12-10', { 'team-1': ['e1'], 'team-2': ['e2'] });
    roster().setTeamMembers('2026-12-10', 'team-2', ['e3']);
    roster().setTeamMembers('2026-12-11', 'team-1', []);
    expect(roster().teamMembersByDate).toEqual({
      '2026-12-10': { 'team-1': ['e1'], 'team-2': ['e3'] },
      '2026-12-11': { 'team-1': [] },
    });
    roster().updateTeamsPerDay('2026-12-10', { 'team-3': [] });
    expect(roster().teamMembersByDate['2026-12-10']).toEqual({ 'team-3': [] });
  });

  it('deletes a date and removes an employee from every roster', () => {
    roster().replaceAllTeamsPerDay({
      '2026-12-10': { 'team-1': ['e1', 'e2'] },
      '2026-12-11': { 'team-2': ['e2'] },
    });
    roster().removeEmployeeFromRosters('e2');
    expect(roster().teamMembersByDate).toEqual({
      '2026-12-10': { 'team-1': ['e1'] },
      '2026-12-11': { 'team-2': [] },
    });
    roster().deleteTeamsPerDay('2026-12-11');
    expect(Object.keys(roster().teamMembersByDate)).toEqual(['2026-12-10']);
  });

  it('does not touch the state when nothing changes', () => {
    roster().replaceAllTeamsPerDay({ '2026-12-10': { 'team-1': ['e1'] } });
    const before = roster().teamMembersByDate;
    roster().removeEmployeeFromRosters('nobody');
    roster().deleteTeamsPerDay('2030-01-01');
    expect(roster().teamMembersByDate).toBe(before);
  });
});

describe('useTeamsPerDayHistoryStore', () => {
  beforeEach(() => history().replaceAllTeamsPerDayHistory([]));

  const teams = [{ slug: 'equipe-1', employees: [{ id: 'e1', name: 'João' }] }];

  it('creates a date only once', () => {
    expect(history().createTeamsPerDayHistory({ date: '2026-12-01', teams })).toBe(true);
    expect(history().createTeamsPerDayHistory({ date: '2026-12-01', teams: [] })).toBe(false);
    expect(history().teamsPerDayHistory).toEqual([{ date: '2026-12-01', teams }]);
  });

  it('updates an existing date in place, or adds it', () => {
    history().createTeamsPerDayHistory({ date: '2026-12-01', teams });
    history().createTeamsPerDayHistory({ date: '2026-12-02', teams });
    history().updateTeamsPerDayHistory('2026-12-01', []);
    history().updateTeamsPerDayHistory('2026-12-03', teams);
    expect(history().teamsPerDayHistory.map((h) => [h.date, h.teams.length])).toEqual([
      ['2026-12-01', 0],
      ['2026-12-02', 1],
      ['2026-12-03', 1],
    ]);
  });

  it('deletes a date', () => {
    history().createTeamsPerDayHistory({ date: '2026-12-01', teams });
    history().deleteTeamsPerDayHistory('2026-12-01');
    expect(history().teamsPerDayHistory).toEqual([]);
  });
});
