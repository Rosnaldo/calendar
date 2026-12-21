/** "a, b, c e mais 2": the first items, without repeats, and how many are left. */
export function describeList(items: string[]): string {
  const unique = [...new Set(items)];
  return unique.slice(0, 3).join(', ') + (unique.length > 3 ? ` e mais ${unique.length - 3}` : '');
}

/** 2026-07-01 → 01/07/2026 */
export const formatDay = (date: string) => date.split('-').reverse().join('/');

/** "01/07/2026, 02/07/2026, 03/07/2026 e mais 2", in order. */
export const describeDates = (dates: string[]) => describeList([...dates].sort().map(formatDay));
