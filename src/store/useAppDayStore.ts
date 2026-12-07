import { create } from 'zustand';
import { dateConfig } from '../config/dateConfig';

export interface AppDayState {
  selectedDate: string;
  setSelectedDate: (dateOrFn: string | ((prev: string) => string)) => void;
  resetToDefaultDate: () => void;
}

export const useAppDayStore = create<AppDayState>((set) => ({
  selectedDate: dateConfig.getDefaultDate(),

  setSelectedDate: (dateOrFn) =>
    set((state) => {
      const nextDate = typeof dateOrFn === 'function' ? dateOrFn(state.selectedDate) : dateOrFn;
      return { selectedDate: nextDate };
    }),

  resetToDefaultDate: () => {
    const defaultDate = dateConfig.getDefaultDate();
    set({ selectedDate: defaultDate });
  },
}));

export default useAppDayStore;
