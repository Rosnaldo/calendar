import type { RecurrentTask } from '../types';
import { Weekday } from '../types';
import { pastOccurrencesToFreeze } from './pastOccurrences';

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
