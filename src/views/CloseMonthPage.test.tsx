import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

  it('the month in progress cannot be closed, even as the oldest open month', () => {
    act(() => {
      useClosedMonthStore.getState().setClosedMonths([{ id: 'closed-month-2026-06', year: '2026', month: '06' }]);
      useTaskStore.setState({ tasks: [], recurrentTasks: [] });
    });
    renderPage();
    expect(document.querySelector('#open-month-2026-07')).toHaveTextContent('Fecha após o fim do mês');
    expect(document.querySelector('#close-month-2026-07')).not.toBeInTheDocument();
  });

  it('asks in a modal, warning that it cannot be undone; cancelling closes nothing', () => {
    renderPage();
    expect(document.querySelector('#confirm-close-month-modal')).not.toBeInTheDocument();
    fireEvent.click(document.querySelector('#close-month-2026-05')!);
    const modal = document.querySelector('#confirm-close-month-modal') as HTMLElement;
    expect(modal).toHaveTextContent('Fechar maio de 2026?');
    expect(modal).toHaveTextContent('Esta ação não pode ser desfeita.');

    fireEvent.click(within(modal).getByText('Cancelar'));
    expect(document.querySelector('#confirm-close-month-modal')).not.toBeInTheDocument();
    expect(apiSend).not.toHaveBeenCalled();
  });

  it('closes a month after a confirmation, then reloads what it changed', async () => {
    renderPage();
    fireEvent.click(document.querySelector('#close-month-2026-05')!);
    expect(apiSend).not.toHaveBeenCalled();
    fireEvent.click(within(document.querySelector('#confirm-close-month-modal') as HTMLElement).getByText('Fechar mês'));

    await waitFor(() => expect(addToast).toHaveBeenCalledWith('success', 'Mês Fechado', expect.stringContaining('Maio de 2026')));
    expect(apiSend).toHaveBeenCalledWith('POST', '/api/closed-months', { year: '2026', month: '05' });
    expect(refetchCollections).toHaveBeenCalledWith(expect.anything(), expect.arrayContaining(['closed-months', 'tasks', 'task-history']));
  });

  it('does not close while changes are still being saved', () => {
    (hasPendingChanges as jest.Mock).mockReturnValue(true);
    renderPage();
    fireEvent.click(document.querySelector('#close-month-2026-05')!);
    fireEvent.click(within(document.querySelector('#confirm-close-month-modal') as HTMLElement).getByText('Fechar mês'));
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
