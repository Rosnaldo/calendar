import { isTaskOnDate } from './utils';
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
