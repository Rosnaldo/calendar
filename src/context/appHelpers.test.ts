import { resolveTeamMembersForDate, type TeamMembersSource } from './appHelpers';

const source = (over: Partial<TeamMembersSource> = {}): TeamMembersSource => ({
  isDateClosed: (date) => date.startsWith('2026-11'), // November is closed
  teams: [
    { id: 'team-3', name: 'Equipe 3', slug: 'equipe-3' },
    { id: 'team-4', name: 'Equipe 4', slug: 'equipe-4' },
  ],
  teamDayEmployeesHistory: [],
  teamMembersByDate: { '2026-11-30': { 'team-3': ['emp-a'] }, '2026-12-01': { 'team-3': ['emp-b'] } },
  ...over,
});

describe('resolveTeamMembersForDate', () => {
  it('ignores the live roster of a day of a closed month without history', () => {
    expect(resolveTeamMembersForDate('2026-11-30', 'team-3', source())).toEqual([]);
  });

  it('reads a day of a closed month from its history', () => {
    const history = [{ date: '2026-11-30', teams: [{ slug: 'equipe-3', employees: [{ id: 'emp-h', name: 'H' }] }] }];
    const s = source({ teamDayEmployeesHistory: history as TeamMembersSource['teamDayEmployeesHistory'] });
    expect(resolveTeamMembersForDate('2026-11-30', 'team-3', s)).toEqual(['emp-h']);
    // A team missing from that day's history was empty.
    expect(resolveTeamMembersForDate('2026-11-30', 'team-4', s)).toEqual([]);
  });

  it('reads a day of an open month from the live roster', () => {
    expect(resolveTeamMembersForDate('2026-12-01', 'team-3', source())).toEqual(['emp-b']);
  });
});
