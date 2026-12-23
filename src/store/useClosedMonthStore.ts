import { create } from 'zustand';
import type { ClosedMonth } from '../types';
import { monthKey } from '../lib/closedMonths';

interface ClosedMonthState {
  closedMonths: ClosedMonth[];
  /** The closed months as YYYY-MM keys, for lookups. */
  closedKeys: ReadonlySet<string>;
  setClosedMonths: (months: ClosedMonth[]) => void;
}

/**
 * Closed months, loaded from the API. Not synced like the other stores: a month
 * is closed by the server (POST /api/closed-months), then reloaded.
 */
export const useClosedMonthStore = create<ClosedMonthState>((set) => ({
  closedMonths: [],
  closedKeys: new Set(),
  setClosedMonths: (months) => {
    const sorted = [...months].sort((a, b) => monthKey(a).localeCompare(monthKey(b)));
    set({ closedMonths: sorted, closedKeys: new Set(sorted.map(monthKey)) });
  },
}));
