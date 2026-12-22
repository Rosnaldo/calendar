import { resolveTeamMembersForDate, type TeamMembersSource } from './appHelpers';

const source = (over: Partial<TeamMembersSource> = {}): TeamMembersSource => ({
  todayDate: '2026-12-22',
  teams: [
    { id: 'team-3', name: 'Equipe 3', slug: 'equipe-3' },
    { id: 'team-4', name: 'Equipe 4', slug: 'equipe-4' },
  ],
  teamDayEmployeesHistory: [],
  teamMembersByDate: { '2026-12-21': { 'team-3': ['emp-a'] }, '2026-12-22': { 'team-3': ['emp-b'] } },
  ...over,
});

describe('resolveTeamMembersForDate', () => {
  it('ignores the live roster of a past day without history', () => {
    expect(resolveTeamMembersForDate('2026-12-21', 'team-3', source())).toEqual([]);
  });

  it('reads a past day from its history', () => {
    const history = [{ date: '2026-12-21', teams: [{ slug: 'equipe-3', employees: [{ id: 'emp-h', name: 'H' }] }] }];
    const s = source({ teamDayEmployeesHistory: history as TeamMembersSource['teamDayEmployeesHistory'] });
    expect(resolveTeamMembersForDate('2026-12-21', 'team-3', s)).toEqual(['emp-h']);
    // A team missing from that day's history was empty.
    expect(resolveTeamMembersForDate('2026-12-21', 'team-4', s)).toEqual([]);
  });

  it('reads today and later from the live roster', () => {
    expect(resolveTeamMembersForDate('2026-12-22', 'team-3', source())).toEqual(['emp-b']);
  });
});
