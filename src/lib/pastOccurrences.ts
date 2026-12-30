import type { RecurrentTask, Task } from '../types';
import { isRecurrenceOccurrence, recurrenceStart } from '../utils';
import { previousDay } from './dayClosing';

// Not crypto.randomUUID: browsers only have it over https or on localhost.
const randomId = () => Math.random().toString(36).slice(2, 11);

const nextDay = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/**
 * Past occurrences to keep as they were when a recurrence is edited: the dates, up to
 * `yesterday`, of the occurrences of the recurrence before the edit (`before`) that, after it
 * (`after`), still have no substitution and no exclusion. They stop at the end date of the
 * edited recurrence, so a recurrence cut short (validUntil) is not continued past its new end.
 */
export function pastOccurrencesToFreeze(before: RecurrentTask, after: RecurrentTask, yesterday: string): string[] {
  const ends = [yesterday, after.endAt || after.validUntil].filter(Boolean) as string[];
  const last = ends.sort()[0];
  const ruled = new Set([
    ...(after.exceptions?.substitutions ?? []).map((s) => s.date),
    ...(after.exceptions?.exclusions ?? []).map((e) => e.date),
  ]);
  const dates: string[] = [];
  for (let d = recurrenceStart(before); d <= last; d = nextDay(d)) {
    if (!ruled.has(d) && isRecurrenceOccurrence(before, d)) dates.push(d);
  }
  return dates;
}

/**
 * An edit of a recurrence (`original` → `edited`) that applies only from the day `from` on.
 * - Each occurrence before it without a substitution gets one (`frozenTasks`) with the original
 *   team, client, hours and notes; existing substitutions stay as they are.
 * - The edited recurrence applies from that day (`startFrom`), or from its own later start, so a new schedule adds nothing
 *   before it. Its service date stays, keeping its fortnightly or monthly pattern.
 * Null when its end is before that day, which would change earlier days.
 * Days of closed months (`isClosed`) are in history already and get nothing.
 */
export function editRecurrenceFrom(
  original: RecurrentTask,
  edited: RecurrentTask,
  from: string,
  isClosed: (date: string) => boolean = () => false,
): { recurrence: RecurrentTask; frozenTasks: Task[] } | null {
  if (from <= recurrenceStart(original)) return { recurrence: edited, frozenTasks: [] };
  const dayBefore = previousDay(from);
  const limit = edited.endAt || edited.validUntil;
  if (limit && limit < from) return null;

  // An earlier day cancelled before stays cancelled, also when the new schedule doesn't have it
  // (the form drops its exclusion then). It needs no exclusion: the recurrence starts later.
  const exclusions = edited.exceptions?.exclusions ?? [];
  const cancelled = new Set(exclusions.map((e) => e.date));
  for (const { date } of original.exceptions?.exclusions ?? []) {
    if (!isRecurrenceOccurrence(edited, date)) cancelled.add(date);
  }
  const kept = (edited.exceptions?.substitutions ?? []).filter((s) => s.date >= from || !cancelled.has(s.date));
  const past = pastOccurrencesToFreeze(
    original,
    { ...edited, exceptions: { substitutions: kept, exclusions: [...cancelled].map((date) => ({ id: date, date })) } },
    dayBefore,
  ).filter((d) => !isClosed(d));

  const rules = past.map((date) => ({ id: `sub-${randomId()}`, date }));
  // Additional days just added before `from` are earlier days too: they get the original options.
  const known = new Set((original.exceptions?.substitutions ?? []).map((s) => s.date));
  const added = kept.map((s) => s.date).filter((d) => d < from && !known.has(d));

  return {
    recurrence: {
      ...edited,
      startFrom: edited.startFrom && edited.startFrom > from ? edited.startFrom : from,
      exceptions: {
        ...edited.exceptions,
        substitutions: [...kept, ...rules].sort((a, b) => a.date.localeCompare(b.date)),
        exclusions: exclusions.filter((e) => e.date >= from),
      },
    },
    frozenTasks: [...past, ...added].map((date) => ({
      id: `substitution-${original.id}-${date}-${randomId()}`,
      teamId: original.teamId,
      date,
      startHour: original.startHour,
      duration: original.duration,
      clientId: original.clientId,
      clientNotes: original.clientNotes,
      isSubstitutionTask: true,
      recurrentTaskId: edited.id,
      originalDate: date,
      isRecurrent: false,
      employees: [], // the whole team of the day
    })),
  };
}
