import type { RecurrentTask } from '../types';
import { isRecurrenceOccurrence } from '../utils';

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
  const ends = [yesterday, after.limiteDate || after.validUntil].filter(Boolean) as string[];
  const last = ends.sort()[0];
  const ruled = new Set([
    ...(after.exceptions?.substitutions ?? []).map((s) => s.date),
    ...(after.exceptions?.exclusions ?? []).map((e) => e.date),
  ]);
  const dates: string[] = [];
  for (let d = before.date; d <= last; d = nextDay(d)) {
    if (!ruled.has(d) && isRecurrenceOccurrence(before, d)) dates.push(d);
  }
  return dates;
}
