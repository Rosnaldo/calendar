import { exclusionsOffSchedule, isRecurrenceOccurrence, isTaskOnDate } from './utils';
import { Weekday, type RecurrentTask, type Task } from './types';

const date = '2026-12-07'; // a Monday
const recurrent: RecurrentTask = {
  id: 'r1', teamId: 'team-1', clientId: 'c1', date: '2026-11-30', startHour: 10, duration: 1,
  isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: [Weekday.Monday],
  exceptions: { substitutions: [{ id: 's', date, taskId: 's1' }] },
};
const substitution: Task = {
  id: 's1', teamId: 'team-1', clientId: 'c1', date, startHour: 14, duration: 1, employees: [],
  isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: date,
};

describe('isTaskOnDate with substitutions', () => {
  it('shows the substitution task in place of the occurrence', () => {
    expect(isTaskOnDate(recurrent, date)).toBe(false);
    expect(isTaskOnDate(substitution, date)).toBe(true);
  });

  it('an exclusion of the recurrent task hides its substitution task too', () => {
    const exclusions = [{ id: 'x', date, recurrentTaskId: 'r1' }];
    expect(isTaskOnDate(recurrent, date, exclusions)).toBe(false);
    expect(isTaskOnDate(substitution, date, exclusions)).toBe(false);
  });

  it("another recurrence's exclusion does not hide it", () => {
    const other = [{ id: 'x', date, recurrentTaskId: 'r2' }];
    expect(isTaskOnDate(substitution, date, other)).toBe(true);
  });
});

describe('occurrences of the recurrence', () => {
  it('a date is an occurrence by the schedule alone, whatever its exceptions', () => {
    const excluded = { ...recurrent, exceptions: { exclusions: [{ id: 'x', date }], substitutions: [{ id: 's', date }] } };
    expect(isRecurrenceOccurrence(excluded, date)).toBe(true);
    expect(isRecurrenceOccurrence(recurrent, '2026-12-08')).toBe(false); // a Tuesday
    expect(isRecurrenceOccurrence(recurrent, '2026-11-23')).toBe(false); // before it starts
  });
});

describe('exclusions only on occurrences of the recurrence', () => {
  it('lists the exclusions that are off the schedule', () => {
    const withExclusions = (dates: string[]) => ({ ...recurrent, exceptions: { exclusions: dates.map((d, i) => ({ id: `x${i}`, date: d })) } });
    expect(exclusionsOffSchedule(withExclusions([date]))).toEqual([]);
    expect(exclusionsOffSchedule(withExclusions([date, '2026-12-08']))).toEqual(['2026-12-08']); // a Tuesday
  });
});

describe('substitutions are free of the schedule', () => {
  it('on a day outside the occurrences, the substitution task is an additional day', () => {
    const tuesday = '2026-12-08';
    const withAdditional = { ...recurrent, exceptions: { substitutions: [{ id: 's', date: tuesday, taskId: 's2' }] } };
    const additional = { ...substitution, id: 's2', date: tuesday, originalDate: tuesday };
    expect(isTaskOnDate(additional, tuesday)).toBe(true);
    // The recurrence keeps its own occurrences
    expect(isTaskOnDate(withAdditional, date)).toBe(true);
    expect(isTaskOnDate(withAdditional, tuesday)).toBe(false);
  });
});
