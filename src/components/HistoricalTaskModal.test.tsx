import { render, fireEvent, waitFor, act } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import CalendarPage from '../views/CalendarPage';
import { TaskHistory } from '../types';
import { useClientStore } from '../store/useClientStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useTeamStore } from '../store/useTeamStore';
import { useAppDayStore } from '../store/useAppDayStore';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { useSession } from '../lib/session';

beforeEach(() => useSession.setState({ loggedIn: true }));

describe('HistoricalTaskModal - Edição de historicalTask', () => {
  const historicalDate = '2026-06-25';
  const histTask: TaskHistory = {
    id: 'hist-task-1',
    teamId: 'team-1',
    date: historicalDate,
    startHour: 9.0,
    duration: 2.0,
    client: { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
    clientNotes: 'Nota original do histórico',
    isRecurrent: true,
    recurrenceType: 'semanal',
    employees: [{ id: 'emp-1', name: 'Carlos Silva' }],
  };

  beforeEach(() => {

    act(() => {
      useAppDayStore.setState({ selectedDate: historicalDate });
      useHistoricalTaskStore.setState({ historicalTasks: [histTask] });
      useTeamStore.setState({
        teams: [
          { id: 'team-1', name: 'Equipe Alfa', slug: 'equipe-alfa' },
          { id: 'team-2', name: 'Equipe Beta', slug: 'equipe-beta' },
        ],
      });
      useClientStore.setState({
        clients: [
          { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
          { id: 'client-2', name: 'João Santos', address: 'Rua B, 20' },
        ],
      });
      useEmployeeStore.setState({
        employees: [
          { id: 'emp-1', name: 'Carlos Silva' },
          { id: 'emp-2', name: 'Ana Paula' },
        ],
      });
    });
  });

  it('ao clicar em um historicalTask no calendário deve abrir o HistoricalTaskModal com os mesmos campos do modal de tarefa única e permitir edição e exclusão', async () => {
    const { container, getByText, queryByText } = render(
      <AppProvider>
        <CalendarPage />
      </AppProvider>
    );

    const card = container.querySelector('#task-card-hist-task-1');
    expect(card).toBeInTheDocument();

    fireEvent.click(card!);

    await waitFor(() => {
      expect(container.querySelector('#historical-task-modal')).toBeInTheDocument();
    });

    // Should NOT open SingleTaskModal or TaskEditChoiceModal
    expect(queryByText('Como deseja prosseguir?')).not.toBeInTheDocument();

    // Verify fields are populated and editable (client, team, employees, date, startHour, duration, notes)
    const teamSelect = container.querySelector('#historical-task-team-select') as HTMLSelectElement;
    const startHourSelect = container.querySelector('#historical-task-start-hour-select') as HTMLSelectElement;
    const durationSelect = container.querySelector('#historical-task-duration-select') as HTMLSelectElement;
    const notesInput = container.querySelector('#historical-task-notes-input') as HTMLTextAreaElement;

    expect(teamSelect.value).toBe('team-1');
    expect(parseFloat(startHourSelect.value)).toBe(9.0);
    expect(parseFloat(durationSelect.value)).toBe(2.0);
    expect(notesInput.value).toBe('Nota original do histórico');
    expect(getByText('Carlos Silva')).toBeInTheDocument();

    // Edit team, start hour, duration, and notes
    fireEvent.change(teamSelect, { target: { value: 'team-2' } });
    fireEvent.change(startHourSelect, { target: { value: '11' } });
    fireEvent.change(durationSelect, { target: { value: '3' } });
    fireEvent.change(notesInput, { target: { value: 'Nota atualizada no histórico' } });

    const saveBtn = container.querySelector('#btn-save-historical-task') as HTMLButtonElement;
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(container.querySelector('#historical-task-modal')).not.toBeInTheDocument();
    });

    const savedHistory = useHistoricalTaskStore.getState().historicalTasks;
    expect(savedHistory).toHaveLength(1);
    expect(savedHistory[0].teamId).toBe('team-2');
    expect(savedHistory[0].startHour).toBe(11);
    expect(savedHistory[0].duration).toBe(3);
    expect(savedHistory[0].clientNotes).toBe('Nota atualizada no histórico');

    // Click again to test deletion from historicalTasks
    const updatedCard = container.querySelector('#task-card-hist-task-1');
    expect(updatedCard).toBeInTheDocument();
    fireEvent.click(updatedCard!);

    await waitFor(() => {
      expect(container.querySelector('#historical-task-modal')).toBeInTheDocument();
    });

    fireEvent.click(container.querySelector('#btn-delete-historical-task')!);
    fireEvent.click(container.querySelector('#btn-confirm-delete-historical-task')!);

    await waitFor(() => {
      expect(container.querySelector('#historical-task-modal')).not.toBeInTheDocument();
    });

    const historyAfterDelete = useHistoricalTaskStore.getState().historicalTasks;
    expect(historyAfterDelete).toHaveLength(0);
  });
});
