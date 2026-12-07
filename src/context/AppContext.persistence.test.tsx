import { act, renderHook } from '@testing-library/react';
import { AppProvider, useApp } from './AppContext';
import { useTaskStore } from '../store/useTaskStore';
import type { RecurrentTask, Task } from '../types';
import { Weekday } from '../types';

const recurrent: RecurrentTask = {
  id: 'r1',
  teamId: 'team-1',
  clientId: 'c1',
  date: '2026-07-01',
  startHour: 9,
  duration: 1,
  isRecurrent: true,
  recurrenceType: 'semanal',
  recurrenceWeekdays: [Weekday.Wednesday],
};
const single: Task = { id: 't1', teamId: 'team-1', clientId: 'c1', date: '2026-07-02', startHour: 8, duration: 1, employees: [] };

const wrapper = ({ children }: { children: React.ReactNode }) => <AppProvider>{children}</AppProvider>;

beforeEach(() => {
  localStorage.clear();
  useTaskStore.setState({ tasks: [single], recurrentTasks: [recurrent] });
});

it('stores occurrence exclusions inside the recurrent task (saved with it), not in localStorage', () => {
  const { result } = renderHook(() => useApp(), { wrapper });

  act(() => {
    result.current.setExceptRecurrentTasks((prev) => [...prev, { id: 'x1', recurrentTaskId: 'r1', date: '2026-07-08' } as any]);
  });

  expect(useTaskStore.getState().recurrentTasks[0].exceptions?.exclusions).toEqual([{ id: 'x1', date: '2026-07-08' }]);
  expect(result.current.exceptRecurrentTasks).toEqual([{ id: 'x1', date: '2026-07-08', recurrentTaskId: 'r1' }]);
  expect(localStorage.length).toBe(0);

  act(() => {
    result.current.setExceptRecurrentTasks((prev) => prev.filter((e) => e.id !== 'x1'));
  });
  expect(useTaskStore.getState().recurrentTasks[0].exceptions?.exclusions).toEqual([]);
});

it('setTasks updaters build on each other within one handler', () => {
  const { result } = renderHook(() => useApp(), { wrapper });

  act(() => {
    result.current.setTasks((prev) => prev.map((t) => (t.id === 't1' ? { ...t, startHour: 10 } : t)));
    result.current.setTasks((prev) => [...prev, { ...single, id: 't2' }]);
  });

  const { tasks } = useTaskStore.getState();
  expect(tasks.map((t) => [t.id, t.startHour])).toEqual([
    ['t1', 10],
    ['t2', 8],
  ]);
  expect(useTaskStore.getState().recurrentTasks.map((t) => t.id)).toEqual(['r1']);
});
