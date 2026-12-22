import { act, fireEvent, render, screen } from '@testing-library/react';
import HistoricalTaskModal from '../components/HistoricalTaskModal';
import SingleTaskModal from '../components/SingleTaskModal';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useTaskStore } from '../store/useTaskStore';
import { useTeamDayEmployeesStore } from '../store/useTeamDayEmployeesStore';
import { useTeamStore } from '../store/useTeamStore';
import type { RecurrentTask, Task } from '../types';
import { AppProvider } from './AppContext';
import { CalendarProvider, useCalendar } from './CalendarContext';

const date = '2026-07-01'; // "today" in tests
const ana = { id: 'e1', name: 'Ana' };
const bia = { id: 'e2', name: 'Bia' };
const caio = { id: 'e3', name: 'Caio' };
const base = { teamId: 'team-1', clientId: 'client-1', date, startHour: 8, duration: 2, employees: [ana, bia] };
const oneOff: Task = { ...base, id: 't1' };
const substitution: Task = { ...base, id: 's1', isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: date };
const recurrence = {
  ...base,
  id: 'r1',
  isRecurrent: true,
  exceptions: { substitutions: [{ id: 'x1', originalDate: date, newDate: date, taskId: 's1' }] },
} as RecurrentTask;

let calendar: ReturnType<typeof useCalendar>;
function Probe() {
  calendar = useCalendar();
  return null;
}

/** The modal with the task as the calendar opens it. */
function EditModal({ id, onClose }: { id: string; onClose: () => void }) {
  calendar = useCalendar();
  const task = calendar.filteredTasksForDay.find((t) => t.id === id)!;
  return (
    <SingleTaskModal
      isOpen onClose={onClose} onSave={calendar.handleSaveTask as any} task={task}
      teams={useTeamStore.getState().teams} clients={[{ id: 'client-1', name: 'Maria' }]}
      defaultDate={date} defaultTeamId={null} defaultHour={8}
    />
  );
}

const open = (ui: React.ReactNode) =>
  render(
    <AppProvider>
      <CalendarProvider>{ui}</CalendarProvider>
    </AppProvider>,
  );

const setUp = (task: Task) => {
  useEmployeeStore.getState().setEmployees([ana, bia, caio]);
  useTeamStore.getState().setTeams([
    { id: 'team-1', name: 'Equipe 1', slug: 'equipe-1' },
    { id: 'team-2', name: 'Equipe 2', slug: 'equipe-2' },
  ]);
  useTeamDayEmployeesStore.getState().replaceAllTeamDayEmployees({ [date]: { 'team-1': ['e1', 'e2'], 'team-2': ['e3'] } });
  useTaskStore.setState({ tasks: [task], recurrentTasks: task.recurrentTaskId ? [recurrence] : [] });
};

const stored = () => useTaskStore.getState().tasks[0].employees!.map((e) => e.name);
const shown = (id: string) => calendar.filteredTasksForDay.find((t) => t.id === id)!.employees!.map((e) => e.name);

describe.each([
  ['one-off task', oneOff],
  ['substitution of a recurrence', substitution],
])('employees of a %s', (_name, task) => {
  beforeEach(() => setUp(task));

  it('saves and shows only the employees left selected', () => {
    const onClose = jest.fn();
    open(<EditModal id={task.id} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /Bia/ }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
    expect(onClose).toHaveBeenCalled();
    expect(stored()).toEqual(['Ana']);
    expect(shown(task.id)).toEqual(['Ana']);
  });

  it('refuses to save with everyone unselected, instead of silently selecting the whole team', () => {
    const onClose = jest.fn();
    open(<EditModal id={task.id} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /Ana/ }));
    fireEvent.click(screen.getByRole('button', { name: /Bia/ }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
    expect(screen.getByText(/Selecione pelo menos um funcionário/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(stored()).toEqual(['Ana', 'Bia']);
  });

  it('takes the employees of the new team when dragged to it', () => {
    open(<Probe />);
    act(() => {
      calendar.setDraggingTask(calendar.filteredTasksForDay.find((t) => t.id === task.id) as Task);
      calendar.setDragOverHour(12);
    });
    act(() => calendar.handleDropRow({ preventDefault: jest.fn() } as any, 'team-2'));
    expect(useTaskStore.getState().tasks[0]).toMatchObject({ teamId: 'team-2', startHour: 12 });
    expect(shown(task.id)).toEqual(['Caio']);
  });
});

it('a substitution left with the whole team follows later changes to the schedule', () => {
  setUp(substitution);
  open(<EditModal id="s1" onClose={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
  act(() => useTeamDayEmployeesStore.getState().setTeamMembers(date, 'team-1', ['e1', 'e2', 'e3']));
  expect(shown('s1')).toEqual(['Ana', 'Bia', 'Caio']);
});

it('editing a past task without touching its employees keeps them', () => {
  setUp(oneOff);
  const onSave = jest.fn(() => true);
  open(
    <HistoricalTaskModal
      isOpen onClose={jest.fn()} onSave={onSave} task={{ ...oneOff, id: 'h1', date: '2026-06-30', client: { id: 'client-1', name: 'Maria' } } as any}
      teams={useTeamStore.getState().teams} clients={[{ id: 'client-1', name: 'Maria' }]}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ employees: [ana, bia] }));
});
