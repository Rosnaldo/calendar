jest.mock('server-only', () => ({}));
jest.mock('../db', () => ({ db: {} }));

import { recurrentTasks, tasks } from '../db/schema';
import { assertAttachedTask, assertRecurrentExceptions } from './recurrenceExceptions';
import { HttpError } from './http';

// Weekly on Mondays from 2026-11-30
const recurrent = (subDates: string[], excDates: string[] = []) => ({
  id: 'r1', date: '2026-11-30', recurrenceType: 'semanal', recurrenceWeekdays: ['Monday'],
  limiteDate: null, validUntil: null,
  exceptions: {
    substitutions: subDates.map((date, i) => ({ id: `s${i}`, taskId: `t${i}`, date })),
    exclusions: excDates.map((date, i) => ({ id: `x${i}`, date })),
  },
});
const fakeTx = (rows: Map<unknown, unknown[]>) =>
  ({ select: () => ({ from: (table: unknown) => ({ where: async () => rows.get(table) ?? [] }) }) }) as never;

describe('server checks of recurrence exceptions', () => {
  it.each([
    ['an occurrence', '2026-12-07'], // a Monday
    ['a day outside the occurrences (an additional day)', '2026-12-08'], // a Tuesday
  ])('accepts a substitution on %s', async (_label, date) => {
    const tx = fakeTx(new Map([[recurrentTasks, [recurrent([date])]]]));
    await expect(assertRecurrentExceptions(tx, 'r1')).resolves.toBeUndefined();
  });

  it('accepts exclusions on occurrences of the recurrence', async () => {
    const tx = fakeTx(new Map([[recurrentTasks, [recurrent([], ['2026-12-07'])]]]));
    await expect(assertRecurrentExceptions(tx, 'r1')).resolves.toBeUndefined();
  });

  it('rejects an exclusion on a date without an occurrence', async () => {
    const tx = fakeTx(new Map([[recurrentTasks, [recurrent([], ['2026-12-08'])]]])); // a Tuesday
    await expect(assertRecurrentExceptions(tx, 'r1')).rejects.toThrow(/Exclusão em data sem ocorrência/);
  });

  const substitution = (over: object = {}) => ({
    id: 't1', isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: '2026-12-08', date: '2026-12-08', ...over,
  });

  it.each(['2026-12-07', '2026-12-08'])('accepts a substitution task on the date of its rule (%s)', async (date) => {
    const tx = fakeTx(new Map<unknown, unknown[]>([
      [tasks, [substitution({ originalDate: date, date })]],
      [recurrentTasks, [recurrent([date])]],
    ]));
    await expect(assertAttachedTask(tx, 't1')).resolves.toBeUndefined();
  });

  it.each([
    ['a date without a rule', { originalDate: '2026-12-09', date: '2026-12-09' }],
    ['a date other than its rule\'s', { date: '2026-12-14' }],
    ['no recurrent task', { recurrentTaskId: null }],
  ])('rejects a substitution task on %s', async (_label, over) => {
    const tx = fakeTx(new Map<unknown, unknown[]>([[tasks, [substitution(over)]], [recurrentTasks, [recurrent(['2026-12-08'])]]]));
    await expect(assertAttachedTask(tx, 't1')).rejects.toThrow(HttpError);
  });

  it('ignores tasks that are not substitutions', async () => {
    const tx = fakeTx(new Map([[tasks, [{ id: 't1', isSubstitutionTask: false, date: '2026-12-08' }]]]));
    await expect(assertAttachedTask(tx, 't1')).resolves.toBeUndefined();
  });
});
