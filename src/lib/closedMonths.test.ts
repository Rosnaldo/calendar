import {
  formatMonth,
  isDateClosed,
  listOpenMonths,
  monthDays,
  nextMonth,
  recurrenceAfterMonth,
  toClosedMonth,
} from './closedMonths';
import { Weekday, type RecurrentTask } from '../types';

const recurrence = (over: Partial<RecurrentTask>): RecurrentTask => ({
  id: 'r1', teamId: 'team-1', clientId: 'c1', date: '2026-07-01', startHour: 10, duration: 1,
  isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Wednesday], ...over,
});

describe('closed months', () => {
  it('a day is closed when its month is', () => {
    const closed = new Set(['2026-06']);
    expect(isDateClosed(closed, '2026-06-30')).toBe(true);
    expect(isDateClosed(closed, '2026-07-01')).toBe(false);
  });

  it('names and counts months', () => {
    expect(toClosedMonth('2026-07')).toEqual({ id: 'closed-month-2026-07', year: '2026', month: '07' });
    expect(nextMonth('2026-12')).toBe('2027-01');
    expect(monthDays('2028-02')).toEqual(expect.objectContaining({ first: '2028-02-01', last: '2028-02-29' }));
    expect(formatMonth('2026-03')).toBe('março de 2026');
  });

  describe('listOpenMonths', () => {
    it('lists every month up to the current one that is not closed, from the oldest month with data', () => {
      expect(listOpenMonths({ closed: ['2026-04', '2026-05'], liveDates: [], currentMonth: '2026-08' })).toEqual([
        '2026-06', '2026-07', '2026-08',
      ]);
      // A month between closed ones is listed too; live data can start before the closed months
      expect(
        listOpenMonths({ closed: ['2026-03', '2026-05'], liveDates: ['2026-01-10'], currentMonth: '2026-06' })
      ).toEqual(['2026-01', '2026-02', '2026-04', '2026-06']);
    });

    it('with none closed, starts at the oldest month with live data', () => {
      expect(listOpenMonths({ closed: [], liveDates: ['2026-07-20', '2026-06-03'], currentMonth: '2026-08' })).toEqual([
        '2026-06', '2026-07', '2026-08',
      ]);
      expect(listOpenMonths({ closed: [], liveDates: [], currentMonth: '2026-08' })).toEqual(['2026-08']);
    });

    it('is empty when the current month is closed', () => {
      expect(listOpenMonths({ closed: ['2026-08'], liveDates: [], currentMonth: '2026-08' })).toEqual([]);
    });
  });

  describe('recurrenceAfterMonth', () => {
    it('a weekly recurrence starts again at its first occurrence after the month, with the later exceptions only', () => {
      const r = recurrence({
        exceptions: {
          exclusions: [{ id: 'x1', date: '2026-07-08' }, { id: 'x2', date: '2026-08-12' }],
          substitutions: [{ id: 's1', taskId: 't1', date: '2026-07-15' }, { id: 's2', taskId: 't2', date: '2026-08-19' }],
        },
      });
      const after = recurrenceAfterMonth(r, '2026-07')!;
      expect(after.startFrom).toBe('2026-08-05'); // first Wednesday of August
      expect(after.exceptions?.exclusions?.map((e) => e.date)).toEqual(['2026-08-12']);
      expect(after.exceptions?.substitutions?.map((s) => s.date)).toEqual(['2026-08-19']);
    });

    it('a fortnightly recurrence keeps its weeks', () => {
      // From Wednesday 01/07: 01/07, 15/07, 29/07, then 12/08
      const after = recurrenceAfterMonth(recurrence({ recurrenceType: 'quinzenal' }), '2026-07')!;
      expect(after.startFrom).toBe('2026-08-12');
    });

    it('a monthly recurrence keeps its week of the month, or its day of the month', () => {
      // 17/07 is in the 3rd week: Fridays 21/08, 18/09...
      const byWeek = recurrence({ date: '2026-07-17', recurrenceType: 'mensal', recurrenceWeekdays: [Weekday.Friday] });
      expect(recurrenceAfterMonth(byWeek, '2026-07')!.startFrom).toBe('2026-08-21');
      const byDay = recurrence({ date: '2026-07-31', recurrenceType: 'mensal', recurrenceWeekdays: undefined });
      expect(recurrenceAfterMonth(byDay, '2026-07')!.startFrom).toBe('2026-08-31');
    });

    it('a recurrence with no occurrence left after the month ends', () => {
      expect(recurrenceAfterMonth(recurrence({ endAt: '2026-07-31' }), '2026-07')).toBeNull();
    });

    it('a recurrence starting after the month is kept as it is', () => {
      for (const r of [recurrence({ date: '2026-08-05' }), recurrence({ startFrom: '2026-08-05' })]) {
        expect(recurrenceAfterMonth(r, '2026-07')).toBe(r);
      }
    });
  });
});
