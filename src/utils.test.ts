import { additionalDays, describeRecurrence, exclusionsOffSchedule, isRecurrenceOccurrence, isTaskOnDate } from './utils';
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

describe('isRecurrenceOccurrence with a fortnightly recurrence', () => {
  // Starts on Wednesday 2026-12-02; its week runs from Sunday 29/11 to Saturday 05/12
  const fortnightly = (recurrenceWeekdays?: Weekday[]): RecurrentTask => ({
    id: 'q1', teamId: 'team-1', clientId: 'c1', date: '2026-12-02', startHour: 10, duration: 1,
    isRecurrent: true, recurrenceType: 'quinzenal', recurrenceWeekdays,
  });
  const on = (r: RecurrentTask, dates: string[]) => dates.filter((d) => isRecurrenceOccurrence(r, d));

  it('repeats on the chosen weekdays every other week, from the service date on', () => {
    const r = fortnightly([Weekday.Monday, Weekday.Wednesday, Weekday.Friday]);
    expect(
      on(r, [
        '2026-11-30', // Mon of the first week, before the service date
        '2026-12-02', '2026-12-04', // first week
        '2026-12-07', '2026-12-09', '2026-12-11', // off week
        '2026-12-14', '2026-12-16', '2026-12-18', // third week
        '2026-12-15', // a Tuesday: not chosen
      ])
    ).toEqual(['2026-12-02', '2026-12-04', '2026-12-14', '2026-12-16', '2026-12-18']);
  });

  it('a Sunday belongs to the week it starts', () => {
    const r = fortnightly([Weekday.Sunday, Weekday.Wednesday]);
    expect(on(r, ['2026-12-06', '2026-12-13', '2026-12-20'])).toEqual(['2026-12-13']);
  });

  it('saved without weekdays, repeats every 14 days on the service date weekday', () => {
    expect(on(fortnightly(undefined), ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-18'])).toEqual([
      '2026-12-02',
      '2026-12-16',
    ]);
  });
});

describe('isRecurrenceOccurrence with a monthly recurrence', () => {
  // Starts on Friday 2026-07-17: the 3rd week of the month (days 15 to 21)
  const monthly = (recurrenceWeekdays?: Weekday[]): RecurrentTask => ({
    id: 'm1', teamId: 'team-1', clientId: 'c1', date: '2026-07-17', startHour: 10, duration: 1,
    isRecurrent: true, recurrenceType: 'mensal', recurrenceWeekdays,
  });
  const on = (r: RecurrentTask, dates: string[]) => dates.filter((d) => isRecurrenceOccurrence(r, d));

  it("repeats on the chosen weekdays of the service date's week of the month", () => {
    const r = monthly([Weekday.Monday, Weekday.Friday]);
    expect(
      on(r, [
        '2026-07-17', '2026-07-20', // July: the 3rd Friday; the 3rd Monday is the 20th
        '2026-07-24', '2026-08-14', // 4th and 2nd Fridays
        '2026-08-17', '2026-08-21', // August: 3rd Monday and 3rd Friday
        '2026-08-18', // a Tuesday: not chosen
        '2026-06-19', // before the service date
      ])
    ).toEqual(['2026-07-17', '2026-07-20', '2026-08-17', '2026-08-21']);
  });

  it('saved without weekdays, repeats on the same day of the month', () => {
    expect(on(monthly(undefined), ['2026-08-17', '2026-08-21', '2026-09-17'])).toEqual(['2026-08-17', '2026-09-17']);
  });
});

describe('describeRecurrence', () => {
  it('names the frequency and its weekdays, in order', () => {
    expect(describeRecurrence('semanal', [Weekday.Friday, Weekday.Monday])).toBe('Semanal aos Segundas, Sextas');
    expect(describeRecurrence('quinzenal', [Weekday.Friday])).toBe('Quinzenal aos Sextas');
    expect(describeRecurrence('mensal', [Weekday.Friday], '2026-07-17')).toBe('Mensal na 3ª semana aos Sextas');
    expect(describeRecurrence('mensal', [])).toBe('Mensal');
  });
});

it('additionalDays: before the start, a fortnightly recurrence counts the same alternate weeks', () => {
  const r: RecurrentTask = {
    ...recurrent, date: '2026-12-28', recurrenceType: 'quinzenal', recurrenceWeekdays: [Weekday.Monday],
    exceptions: { substitutions: ['2026-11-30', '2026-12-14', '2026-12-21'].map((date) => ({ id: date, date })) },
  };
  expect(additionalDays(r)).toEqual(['2026-12-21']);
});
