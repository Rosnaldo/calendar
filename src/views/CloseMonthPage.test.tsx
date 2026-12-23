import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CloseMonthPage from './CloseMonthPage';
import { useApp } from '../context/AppContext';
import { apiSend } from '../lib/api';
import { refetchCollections } from '../app/DataLoader';
import { hasPendingChanges } from '../store/sync';
import { useClosedMonthStore } from '../store/useClosedMonthStore';
import { useTaskStore } from '../store/useTaskStore';
import { useSession } from '../lib/session';
import { buildRecurrentTask, buildTask } from '../utils';
import { Weekday } from '../types';

jest.mock('../context/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../lib/api', () => ({ apiSend: jest.fn() }));
jest.mock('../app/DataLoader', () => ({ refetchCollections: jest.fn() }));
jest.mock('../store/sync', () => ({ ...jest.requireActual('../store/sync'), hasPendingChanges: jest.fn() }));

const addToast = jest.fn();

function renderPage() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <CloseMonthPage />
    </QueryClientProvider>
  );
}

describe('CloseMonthPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSession.setState({ loggedIn: true });
    (useApp as jest.Mock).mockReturnValue({ addToast, exceptRecurrentTasks: [] });
    (hasPendingChanges as jest.Mock).mockReturnValue(false);
    (apiSend as jest.Mock).mockResolvedValue({
      closedMonth: { id: 'closed-month-2026-05', year: '2026', month: '05' },
      historyTasks: 5, deletedTasks: 1, rosterDays: 0, movedRecurrences: 1, deletedRecurrences: 0,
    });
    act(() => {
      // Today is 2026-07-01 in tests; April is the last closed month
      useClosedMonthStore.getState().setClosedMonths([{ id: 'closed-month-2026-04', year: '2026', month: '04' }]);
      useTaskStore.setState({
        tasks: [buildTask({ id: 't1', date: '2026-05-12' }), buildTask({ id: 't2', date: '2026-06-03' })],
        // Every Monday from 04/05: 4 in May
        recurrentTasks: [buildRecurrentTask({ id: 'r1', date: '2026-05-04', recurrenceWeekdays: [Weekday.Monday] })],
      });
    });
  });

  it('lists the open months, oldest first, with what their closing moves to history', () => {
    renderPage();
    expect(screen.getByText(/Último mês fechado: Abril de 2026/)).toBeInTheDocument();
    const items = Array.from(document.querySelectorAll('#open-months-list > li')).map((li) => li.id);
    expect(items).toEqual(['open-month-2026-05', 'open-month-2026-06', 'open-month-2026-07']);
    expect(document.querySelector('#open-month-2026-05')).toHaveTextContent('1 tarefa(s) única(s) · 4 ocorrência(s)');
    expect(document.querySelector('#open-month-2026-07')).toHaveTextContent('Em andamento');

    // Only the oldest can be closed
    expect(document.querySelector('#close-month-2026-05')).toBeInTheDocument();
    expect(document.querySelector('#close-month-2026-06')).not.toBeInTheDocument();
    expect(document.querySelector('#open-month-2026-06')).toHaveTextContent('Feche antes maio de 2026');
  });

  it('closes a month after a confirmation, then reloads what it changed', async () => {
    renderPage();
    fireEvent.click(document.querySelector('#close-month-2026-05')!);
    expect(apiSend).not.toHaveBeenCalled();
    fireEvent.click(document.querySelector('#confirm-close-month-2026-05')!);

    await waitFor(() => expect(addToast).toHaveBeenCalledWith('success', 'Mês Fechado', expect.stringContaining('Maio de 2026')));
    expect(apiSend).toHaveBeenCalledWith('POST', '/api/closed-months', { year: '2026', month: '05' });
    expect(refetchCollections).toHaveBeenCalledWith(expect.anything(), expect.arrayContaining(['closed-months', 'tasks', 'task-history']));
  });

  it('does not close while changes are still being saved', () => {
    (hasPendingChanges as jest.Mock).mockReturnValue(true);
    renderPage();
    fireEvent.click(document.querySelector('#close-month-2026-05')!);
    fireEvent.click(document.querySelector('#confirm-close-month-2026-05')!);
    expect(apiSend).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledWith('warning', 'Alterações sendo salvas', expect.any(String));
  });

  it('visitors see the months but cannot close them', () => {
    useSession.setState({ loggedIn: false });
    renderPage();
    expect(document.querySelector('#open-month-2026-05')).toBeInTheDocument();
    expect(document.querySelector('#close-month-2026-05')).not.toBeInTheDocument();
  });
});
