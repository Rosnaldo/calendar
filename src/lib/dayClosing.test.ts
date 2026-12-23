import { buildDayClosing, dayIn, planDayClosing, previousDay } from './dayClosing';
import { Weekday, type RecurrentTask, type Task, type Team } from '../types';

const teams: Team[] = [
  { id: 'team-1', name: 'Equipe 1', slug: 'equipe-1' },
  { id: 'team-2', name: 'Equipe 2', slug: 'equipe-2' },
];
const ana = { id: 'e1', name: 'Ana' };
const bia = { id: 'e2', name: 'Bia' };

const task = (over: Partial<Task> = {}): Task => ({
  id: 't1', teamId: 'team-1', clientId: 'c1', date: '2026-12-07', startHour: 8, duration: 2, employees: [bia], ...over,
});
const weekly = (over: Partial<RecurrentTask> = {}): RecurrentTask => ({
  id: 'r1', teamId: 'team-2', clientId: 'c2', date: '2026-11-30', startHour: 10, duration: 1,
  isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Monday], ...over,
});

describe('dates', () => {
  it('computes the day in the business time zone', () => {
    // 02:00 UTC on the 8th is still the 7th in São Paulo (UTC-3).
    expect(dayIn('America/Sao_Paulo', new Date('2026-12-08T02:00:00Z'))).toBe('2026-12-07');
    expect(dayIn('UTC', new Date('2026-12-08T02:00:00Z'))).toBe('2026-12-08');
  });

  it('gets the previous day across month and year boundaries', () => {
    expect(previousDay('2026-12-08')).toBe('2026-12-07');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });
});

describe('buildDayClosing', () => {
  const date = '2026-12-07'; // a Monday

  it('archives one-off tasks and recurrent occurrences of the day, with the roster employees', () => {
    const result = buildDayClosing({
      date,
      tasks: [task({ employees: [] }), task({ id: 't2', date: '2026-12-08' })],
      recurrentTasks: [weekly(), weekly({ id: 'r2', recurrenceWeekdays: [Weekday.Tuesday] })],
      teams,
      roster: { date, teams: [{ slug: 'equipe-1', employees: [ana] }] },
    });

    expect(result.history).toEqual([
      expect.objectContaining({ id: 'hist-t1-2026-12-07', date, isRecurrent: false, employees: [ana] }),
      // Nobody in team 2 that day.
      expect.objectContaining({ id: 'hist-r1-2026-12-07', date, isRecurrent: true, recurrentTaskId: 'r1', recurrenceType: 'semanal', employees: [] }),
    ]);
    expect(result.closedTaskIds).toEqual(['t1']);
    expect(result.teamsHistory).toEqual([
      { slug: 'equipe-1', employees: [ana] },
      { slug: 'equipe-2', employees: [] },
    ]);
  });

  it('keeps a copy of each task\'s client instead of its id', () => {
    const clients = [
      { id: 'c1', name: 'Maria', address: 'Rua A, 10', phone: '11999', createdAt: 'x' } as never,
      { id: 'c2', name: 'João' },
    ];
    const { history } = buildDayClosing({ date, tasks: [task()], recurrentTasks: [weekly()], teams, clients });
    expect(history.map((h) => h.client)).toEqual([
      { id: 'c1', name: 'Maria', address: 'Rua A, 10', phone: '11999' },
      { id: 'c2', name: 'João' },
    ]);
    expect(history[0]).not.toHaveProperty('clientId');
    // A client that no longer exists leaves no copy.
    expect(buildDayClosing({ date, tasks: [task()], recurrentTasks: [], teams }).history[0].client).toBeNull();
  });

  it('keeps the employees chosen for one-off and substitution tasks; recurrences use the roster', () => {
    const { history } = buildDayClosing({
      date,
      tasks: [task(), task({ id: 's1', recurrentTaskId: 'r9', isSubstitutionTask: true })],
      recurrentTasks: [weekly({ teamId: 'team-1', employees: [bia] })],
      teams,
      roster: { date, teams: [{ slug: 'equipe-1', employees: [ana, bia] }] },
    });
    expect(history.map((h) => h.employees)).toEqual([[bia], [bia], [ana, bia]]);
  });

  it('skips excluded and substituted occurrences', () => {
    const { history } = buildDayClosing({
      date,
      tasks: [],
      recurrentTasks: [
        weekly({ exceptions: { exclusions: [{ id: 'x', date }] } }),
        weekly({ id: 'r2', exceptions: { substitutions: [{ id: 's', date }] } }),
      ],
      teams,
    });
    expect(history).toEqual([]);
  });

  it('an exclusion overrides the substitution task of that day', () => {
    const { history, closedTaskIds } = buildDayClosing({
      date,
      tasks: [task({ id: 's1', isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: date })],
      recurrentTasks: [
        weekly({ exceptions: { exclusions: [{ id: 'x', date }], substitutions: [{ id: 's', date, taskId: 's1' }] } }),
      ],
      teams,
    });
    expect(history).toEqual([]);
    expect(closedTaskIds).toEqual([]);
  });
});

describe('planDayClosing', () => {
  const date = '2026-12-07'; // a Monday
  const roster = { date, teams: [{ slug: 'equipe-1', employees: [ana] }] };

  it('archives the day\'s tasks, recurrent occurrences and roster, and clears the live ones', () => {
    const plan = planDayClosing({
      date,
      tasks: [task()],
      recurrentTasks: [weekly()],
      teams,
      roster,
      alreadyClosed: false,
    });
    expect(plan.history.map((h) => h.id)).toEqual(['hist-t1-2026-12-07', 'hist-r1-2026-12-07']);
    expect(plan.teamsHistory).toEqual({
      date,
      teams: [
        { slug: 'equipe-1', employees: [ana] },
        { slug: 'equipe-2', employees: [] },
      ],
    });
    expect(plan.taskIds).toEqual(['t1']);
    expect(plan.deleteRoster).toBe(true);
  });

  it('records an empty roster history even for a day without tasks', () => {
    const plan = planDayClosing({ date, tasks: [], recurrentTasks: [], teams, alreadyClosed: false });
    expect(plan.history).toEqual([]);
    expect(plan.teamsHistory?.teams).toHaveLength(2);
    expect(plan.deleteRoster).toBe(false);
  });

  it('on a day already closed, archives only leftovers, a live roster included', () => {
    const plan = planDayClosing({
      date,
      tasks: [task({ id: 'late' })],
      recurrentTasks: [weekly()],
      teams,
      roster,
      alreadyClosed: true,
    });
    expect(plan.history.map((h) => h.id)).toEqual(['hist-late-2026-12-07']);
    // Recorded before the live roster is deleted; recordDay keeps what history already has.
    expect(plan.teamsHistory?.date).toBe(date);
    expect(plan.taskIds).toEqual(['late']);
    expect(plan.deleteRoster).toBe(true);
  });

  it('plans nothing on a second run', () => {
    const plan = planDayClosing({ date, tasks: [], recurrentTasks: [weekly()], teams, alreadyClosed: true });
    expect(plan).toEqual({ history: [], teamsHistory: null, taskIds: [], deleteRoster: false });
  });
});
