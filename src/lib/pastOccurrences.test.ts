import type { RecurrentTask } from '../types';
import { Weekday } from '../types';
import { additionalDays, isRecurrenceOccurrence } from '../utils';
import { editRecurrenceFrom, pastOccurrencesToFreeze } from './pastOccurrences';

// Weekly on Mondays from 2026-11-30
const weekly = (d: Partial<RecurrentTask> = {}) =>
  ({
    id: 'r1', teamId: 't1', date: '2026-11-30', startHour: 8, duration: 2, isRecurrent: true,
    recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Monday], ...d,
  }) as RecurrentTask;

describe('pastOccurrencesToFreeze', () => {
  it('takes the past occurrences up to yesterday', () => {
    expect(pastOccurrencesToFreeze(weekly(), weekly(), '2026-12-21')).toEqual(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
  });

  it('skips dates with a substitution or an exclusion after the edit', () => {
    const after = weekly({
      exceptions: { substitutions: [{ id: 's', date: '2026-12-07' }], exclusions: [{ id: 'x', date: '2026-12-14' }] },
    });
    expect(pastOccurrencesToFreeze(weekly(), after, '2026-12-21')).toEqual(['2026-11-30', '2026-12-21']);
  });

  it('follows the schedule from before the edit', () => {
    const after = weekly({ recurrenceWeekdays: [Weekday.Tuesday], startHour: 10 });
    expect(pastOccurrencesToFreeze(weekly(), after, '2026-12-10')).toEqual(['2026-11-30', '2026-12-07']);
  });

  it('stops at the end date of the edited recurrence', () => {
    expect(pastOccurrencesToFreeze(weekly(), weekly({ validUntil: '2026-12-08' }), '2026-12-21')).toEqual(['2026-11-30', '2026-12-07']);
  });

  it('is empty for a recurrence that starts today or later', () => {
    expect(pastOccurrencesToFreeze(weekly({ date: '2026-12-28' }), weekly(), '2026-12-22')).toEqual([]);
  });
});

describe('editRecurrenceFrom', () => {
  const dates = (list: { date: string }[] = []) => list.map((x) => x.date);

  it('keeps the earlier occurrences with the previous options and starts the edited rule from the day on', () => {
    const { recurrence, frozenTasks } = editRecurrenceFrom(weekly(), weekly({ startHour: 10, teamId: 't2' }), '2026-12-14')!;
    expect(frozenTasks.map((t) => [t.date, t.startHour, t.teamId])).toEqual([['2026-11-30', 8, 't1'], ['2026-12-07', 8, 't1']]);
    expect(recurrence).toEqual(expect.objectContaining({ date: '2026-11-30', startFrom: '2026-12-14', startHour: 10, teamId: 't2' }));
    expect(dates(recurrence.exceptions?.substitutions)).toEqual(['2026-11-30', '2026-12-07']);
    expect(additionalDays(recurrence)).toEqual([]);
  });

  it('leaves days with a substitution alone, and cancelled days cancelled', () => {
    const exceptions = {
      substitutions: [{ id: 's', taskId: 'own', date: '2026-11-30' }],
      exclusions: [{ id: 'x', date: '2026-12-07' }],
    };
    // Moved to Tuesdays: the form drops the exclusion of the Monday
    const edited = weekly({ recurrenceWeekdays: [Weekday.Tuesday], exceptions: { ...exceptions, exclusions: [] } });
    const { recurrence, frozenTasks } = editRecurrenceFrom(weekly({ exceptions }), edited, '2026-12-21')!;
    expect(dates(frozenTasks)).toEqual(['2026-12-14']);
    expect(recurrence.startFrom).toBe('2026-12-21');
    expect(recurrence.exceptions?.substitutions?.[0]).toEqual(exceptions.substitutions[0]);
    expect(isRecurrenceOccurrence(recurrence, '2026-12-15')).toBe(false); // no new Tuesday before the day
  });

  it('keeps the weeks of a fortnightly recurrence', () => {
    const r = weekly({ recurrenceType: 'quinzenal' }); // 30/11, 14/12, 28/12
    const { recurrence, frozenTasks } = editRecurrenceFrom(r, r, '2026-12-15')!;
    expect(dates(frozenTasks)).toEqual(['2026-11-30', '2026-12-14']);
    expect(recurrence).toEqual(expect.objectContaining({ date: '2026-11-30', startFrom: '2026-12-15' }));
    expect(['2026-12-14', '2026-12-21', '2026-12-28'].filter((d) => isRecurrenceOccurrence(recurrence, d))).toEqual(['2026-12-28']);
  });

  it('freezes nothing in closed months, nor when edited from its first day', () => {
    const closed = (d: string) => d < '2026-12-01';
    expect(dates(editRecurrenceFrom(weekly(), weekly(), '2026-12-14', closed)!.frozenTasks)).toEqual(['2026-12-07']);
    const edited = weekly({ startHour: 10 });
    expect(editRecurrenceFrom(weekly(), edited, '2026-11-30')).toEqual({ recurrence: edited, frozenTasks: [] });
  });

  it('can end on the day itself, with or without an occurrence on it', () => {
    const on = editRecurrenceFrom(weekly(), weekly({ endAt: '2026-12-14' }), '2026-12-14')!;
    expect(on.recurrence).toEqual(expect.objectContaining({ startFrom: '2026-12-14', endAt: '2026-12-14' }));
    expect(isRecurrenceOccurrence(on.recurrence, '2026-12-14')).toBe(true);
    expect(isRecurrenceOccurrence(on.recurrence, '2026-12-21')).toBe(false);

    const tuesdays = weekly({ endAt: '2026-12-14', recurrenceWeekdays: [Weekday.Tuesday] });
    const off = editRecurrenceFrom(weekly(), tuesdays, '2026-12-14')!;
    expect(dates(off.frozenTasks)).toEqual(['2026-11-30', '2026-12-07']);
    for (const d of ['2026-12-01', '2026-12-08', '2026-12-15']) expect(isRecurrenceOccurrence(off.recurrence, d)).toBe(false);
  });

  it('a later start picked for the edited rule is kept, and earlier occurrences up to the day stay', () => {
    const edited = weekly({ date: '2026-12-28', startFrom: '2026-12-28' });
    const { recurrence, frozenTasks } = editRecurrenceFrom(weekly(), edited, '2026-12-14')!;
    expect(dates(frozenTasks)).toEqual(['2026-11-30', '2026-12-07']);
    expect(recurrence.startFrom).toBe('2026-12-28');
  });

  it('is null with a limit before the day', () => {
    expect(editRecurrenceFrom(weekly(), weekly({ endAt: '2026-12-08' }), '2026-12-14')).toBeNull();
  });
});
