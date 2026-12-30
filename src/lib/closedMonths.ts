/**
 * Closed months: which days are frozen in history. Pure functions, shared by the
 * browser (calendar, close-month page) and the server (src/server/closeMonth.ts).
 */
import type { ClosedMonth, RecurrentTask } from '../types';
import { isRecurrenceOccurrence, recurrenceStart } from '../utils';

/** YYYY-MM of a date (YYYY-MM-DD) or of a closed month. */
export const monthKey = (m: string | Pick<ClosedMonth, 'year' | 'month'>): string =>
  typeof m === 'string' ? m.slice(0, 7) : `${m.year}-${m.month}`;

/** The id of a closed month: one per month, so recording it twice does nothing. */
export const closedMonthId = (key: string) => `closed-month-${key}`;

export const toClosedMonth = (key: string): ClosedMonth => ({
  id: closedMonthId(key),
  year: key.slice(0, 4),
  month: key.slice(5, 7),
});

/** Whether `date` (YYYY-MM-DD) is in one of the `closed` months (YYYY-MM keys). */
export const isDateClosed = (closed: ReadonlySet<string>, date: string) => closed.has(monthKey(date));

/** The month after `key` (YYYY-MM). */
export function nextMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

/** First and last day (YYYY-MM-DD) of a month. */
export function monthDays(key: string): { first: string; last: string; days: string[] } {
  const [y, m] = key.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`);
  return { first: days[0], last: days[count - 1], days };
}

export interface OpenMonthsInput {
  /** Closed months, as YYYY-MM keys. */
  closed: Iterable<string>;
  /** Dates (YYYY-MM-DD) of live data: one-off tasks and the start of recurrences. */
  liveDates: Iterable<string>;
  /** The current month (YYYY-MM): later months are not listed. */
  currentMonth: string;
}

/**
 * The months still to be closed, oldest first: every month up to the current one
 * that is not closed, from the oldest month with data (closed, or with live
 * tasks or recurrences). Months are closed in this order, oldest first.
 */
export function listOpenMonths({ closed, liveDates, currentMonth }: OpenMonthsInput): string[] {
  const closedKeys = new Set(closed);
  const oldest = [...closedKeys, ...[...liveDates].map(monthKey)].sort()[0];
  const start = oldest && oldest < currentMonth ? oldest : currentMonth;
  const months: string[] = [];
  for (let m = start; m <= currentMonth; m = nextMonth(m)) if (!closedKeys.has(m)) months.push(m);
  return months;
}

/**
 * First occurrence of `r`'s schedule after `date`, within its limit; undefined
 * when it has none left. Exceptions are not considered.
 */
export function nextOccurrenceAfter(r: RecurrentTask, date: string): string | undefined {
  const limit = r.endAt || r.validUntil;
  const d = new Date(`${date}T12:00:00Z`);
  // Two years is past any schedule (a monthly one can skip a few months).
  for (let i = 0; i < 800; i++) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.toISOString().slice(0, 10);
    if (limit && day > limit) return undefined;
    if (isRecurrenceOccurrence(r, day)) return day;
  }
  return undefined;
}

/**
 * A recurrence once `month` (YYYY-MM) is closed: it starts again at its first
 * occurrence after the month, with only the exceptions after it; null when it has
 * no occurrence left. Its service date stays, so every schedule keeps its pattern: a
 * fortnightly one stays on the same weeks, a monthly one on the same week or day
 * of the month.
 */
export function recurrenceAfterMonth(r: RecurrentTask, month: string): RecurrentTask | null {
  const { last } = monthDays(month);
  if (recurrenceStart(r) > last) return r;
  const next = nextOccurrenceAfter(r, last);
  if (!next) return null;
  const after = <T extends { date: string }>(rules?: T[]) => rules?.filter((x) => x.date > last);
  return {
    ...r,
    startFrom: next,
    exceptions: r.exceptions && {
      ...r.exceptions,
      ...(r.exceptions.exclusions && { exclusions: after(r.exceptions.exclusions) }),
      ...(r.exceptions.substitutions && { substitutions: after(r.exceptions.substitutions) }),
    },
  };
}

const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** "julho de 2026" for 2026-07. */
export const formatMonth = (key: string) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} de ${key.slice(0, 4)}`;
