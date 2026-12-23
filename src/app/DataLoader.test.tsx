import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from '../context/AppContext';
import { useClientStore } from '../store/useClientStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { useTaskStore } from '../store/useTaskStore';
import { useTeamStore } from '../store/useTeamStore';
import DataLoader from './DataLoader';
import { useSession } from '../lib/session';

const api: Record<string, unknown> = {
  '/api/teams': [
    { id: 'team-a', name: 'A', slug: 'equipe-a' },
    { id: 'team-b', name: 'B', slug: 'equipe-b' },
  ],
  '/api/clients': [{ id: 'client-1', name: 'Maria' }],
  '/api/employees': [
    { id: 'emp-1', name: 'João' },
    { id: 'emp-2', name: 'Bia' },
  ],
  '/api/tasks': [
    { id: 't1', teamId: 'team-a', clientId: 'client-1', date: '2026-07-01', startHour: 8, duration: 2, employees: [] },
  ],
  '/api/recurrent-tasks': [
    { id: 'r1', teamId: 'team-b', clientId: 'client-1', date: '2026-07-01', startHour: 9, duration: 1, isRecurrent: true, employees: [] },
  ],
  '/api/task-history': [
    { id: 'h1', teamId: 'team-a', clientId: 'client-1', date: '2026-06-30', startHour: 8, duration: 1, employees: [] },
  ],
  '/api/team-day-employees': [
    { date: '2026-07-01', teams: [{ slug: 'equipe-a', employees: [{ id: 'emp-1', name: 'João' }] }, { slug: 'equipe-b', employees: [] }] },
  ],
  '/api/team-day-employees-history': [
    { date: '2026-06-30', teams: [{ slug: 'equipe-a', employees: [{ id: 'emp-2', name: 'Bia' }] }] },
  ],
  '/api/closed-months': [{ id: 'closed-month-2026-06', year: '2026', month: '06' }],
};

let writes: string[] = [];

function mockFetch(failPath?: string, overrides: Record<string, unknown> = {}) {
  writes = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    if (path === failPath) {
      return { ok: false, status: 500, json: async () => ({ error: 'Banco indisponível' }) } as Response;
    }
    if (init?.method && init.method !== 'GET') writes.push(`${init.method} ${path}`);
    return { ok: true, status: 200, json: async () => overrides[path] ?? api[path] ?? {} } as Response;
  }) as typeof fetch;
}

function Probe() {
  const { teamMembersByDate, teamDayEmployeesHistory, closedMonthKeys, TODAY_DATE } = useApp();
  return (
    <pre data-testid="probe">
      {JSON.stringify({
        teamMembersByDate,
        historyDates: teamDayEmployeesHistory.map((h) => h.date),
        closedMonths: [...closedMonthKeys],
        today: TODAY_DATE,
      })}
    </pre>
  );
}

function renderLoader() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AppProvider>
        <DataLoader>
          <Probe />
        </DataLoader>
      </AppProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => useSession.setState({ loggedIn: true }));

describe('DataLoader', () => {
  it('loads every entity from the API into the stores', async () => {
    mockFetch();

    renderLoader();
    expect(screen.getByText(/Carregando dados/)).toBeInTheDocument();

    const probe = await screen.findByTestId('probe');
    expect(useTeamStore.getState().teams.map((t) => t.id)).toEqual(['team-a', 'team-b']);
    expect(useClientStore.getState().clients).toEqual(api['/api/clients']);
    expect(useEmployeeStore.getState().employees).toHaveLength(2);
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual(['t1']);
    expect(useTaskStore.getState().recurrentTasks.map((t) => t.id)).toEqual(['r1']);
    expect(useHistoricalTaskStore.getState().historicalTasks.map((t) => t.id)).toEqual(['h1']);

    await waitFor(() => {
      const { teamMembersByDate, historyDates } = JSON.parse(probe.textContent!);
      // Slugs become team ids; a team with an empty roster is kept as [].
      expect(teamMembersByDate['2026-07-01']).toEqual({ 'team-a': ['emp-1'], 'team-b': [] });
      expect(historyDates).toEqual(['2026-06-30']);
    });
    const { closedMonths, today } = JSON.parse(probe.textContent!);
    expect(closedMonths).toEqual(['2026-06']);
    expect(today).toBe('2026-07-01');

    // Data that came from the server is not sent back.
    await new Promise((r) => setTimeout(r, 600)); // longer than the sync delay
    expect(writes).toEqual([]);
  });

  it('moves "today" past a closed month', async () => {
    mockFetch(undefined, {
      '/api/closed-months': [
        { id: 'closed-month-2026-06', year: '2026', month: '06' },
        { id: 'closed-month-2026-07', year: '2026', month: '07' },
      ],
    });
    renderLoader();
    const { closedMonths, today } = JSON.parse((await screen.findByTestId('probe')).textContent!);
    expect(closedMonths).toEqual(['2026-06', '2026-07']);
    expect(today).toBe('2026-08-01');
  });

  it('sends nothing for visitors', async () => {
    useSession.setState({ loggedIn: false });
    mockFetch();

    renderLoader();
    await screen.findByTestId('probe');
    useClientStore.getState().addClient({ name: 'Visitante' });
    await new Promise((r) => setTimeout(r, 600)); // longer than the sync delay
    expect(writes).toEqual([]);
  });

  it('shows the API error and does not render the page', async () => {
    mockFetch('/api/tasks');
    renderLoader();
    expect(await screen.findByText('Banco indisponível')).toBeInTheDocument();
    expect(screen.queryByTestId('probe')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tentar novamente/ })).toBeInTheDocument();
  });
});
