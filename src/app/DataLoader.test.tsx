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
  '/api/teams-per-day': [
    { date: '2026-07-01', teams: [{ slug: 'equipe-a', employees: [{ id: 'emp-1', name: 'João' }] }, { slug: 'equipe-b', employees: [] }] },
  ],
  '/api/teams-per-day-history': [
    { date: '2026-06-30', teams: [{ slug: 'equipe-a', employees: [{ id: 'emp-2', name: 'Bia' }] }] },
  ],
};

let writes: string[] = [];

function mockFetch(failPath?: string) {
  writes = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), 'http://localhost').pathname;
    if (path === failPath) {
      return { ok: false, status: 500, json: async () => ({ error: 'Banco indisponível' }) } as Response;
    }
    if (init?.method && init.method !== 'GET') writes.push(`${init.method} ${path}`);
    return { ok: true, status: 200, json: async () => api[path] ?? {} } as Response;
  }) as typeof fetch;
}

function Probe() {
  const { teamMembersByDate, teamsPerDayHistory, concludedDays, TODAY_DATE } = useApp();
  return (
    <pre data-testid="probe">
      {JSON.stringify({
        teamMembersByDate,
        historyDates: teamsPerDayHistory.map((h) => h.date),
        concludedDays,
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
  beforeEach(() => {
    localStorage.clear();
  });

  it('loads every entity from the API into the stores', async () => {
    // A roster saved only in this browser must survive the load.
    localStorage.setItem(
      'team_calendar_members_by_date_v2',
      JSON.stringify({ '2026-08-01': { 'team-a': ['emp-2'] } }),
    );
    localStorage.setItem(
      'team_calendar_teams_per_day_history',
      JSON.stringify([{ date: '2026-05-01', teams: [] }]),
    );
    // Old localStorage-only state: an occurrence removed from recurrence r1,
    // and today (2026-07-01 in tests) already concluded by hand.
    localStorage.setItem(
      'team_calendar_exceptions_v2',
      JSON.stringify([
        { id: 'x1', recurrentTaskId: 'r1', date: '2026-07-08' },
        { id: 'x2', recurrentTaskId: 'gone', date: '2026-07-09' },
      ]),
    );
    localStorage.setItem('team_calendar_concluded_days_v2', JSON.stringify(['2026-07-01']));
    localStorage.setItem('team_calendar_toast_logs_v2', '[]');
    mockFetch();

    renderLoader();
    expect(screen.getByText(/Carregando dados/)).toBeInTheDocument();

    const probe = await screen.findByTestId('probe');
    expect(useTeamStore.getState().teams.map((t) => t.id)).toEqual(['team-a', 'team-b']);
    expect(useClientStore.getState().clients).toEqual(api['/api/clients']);
    expect(useEmployeeStore.getState().employees).toHaveLength(2);
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual(['t1']);
    expect(useTaskStore.getState().recurrentTasks.map((t) => t.id)).toEqual(['r1']);
    // Exclusions now live in the recurrent task; ones for unknown tasks are dropped.
    expect(useTaskStore.getState().recurrentTasks[0].exceptions?.exclusions).toEqual([
      { id: 'x1', date: '2026-07-08' },
    ]);
    expect(useHistoricalTaskStore.getState().historicalTasks.map((t) => t.id)).toEqual(['h1']);

    await waitFor(() => {
      const { teamMembersByDate, historyDates } = JSON.parse(probe.textContent!);
      // Slugs become team ids; a team with an empty roster is kept as [].
      expect(teamMembersByDate['2026-07-01']).toEqual({ 'team-a': ['emp-1'], 'team-b': [] });
      expect(teamMembersByDate['2026-08-01']).toEqual({ 'team-a': ['emp-2'] });
      expect(historyDates).toEqual(expect.arrayContaining(['2026-05-01', '2026-06-30']));
    });
    const { concludedDays, today } = JSON.parse(probe.textContent!);
    // Days with history, plus the legacy list, are concluded...
    expect(concludedDays).toEqual(['2026-05-01', '2026-06-30', '2026-07-01']);
    // ...and "today" moves past the ones already concluded.
    expect(today).toBe('2026-07-02');

    // The legacy localStorage copies are moved to the stores...
    expect(localStorage.getItem('team_calendar_members_by_date_v2')).toBeNull();
    expect(localStorage.getItem('team_calendar_teams_per_day_history')).toBeNull();
    expect(localStorage.length).toBe(0);
    // ...and what existed only in this browser is uploaded (the roster of
    // 2026-08-01, the exclusion of r1). Data that came from the server is not
    // sent back. The legacy history day has no teams, so it is not uploaded.
    await waitFor(() =>
      expect(writes.sort()).toEqual(['PATCH /api/recurrent-tasks/r1', 'PUT /api/teams-per-day/2026-08-01']),
    );
  });

  it('sends nothing for visitors and keeps the data saved only in their browser', async () => {
    useSession.setState({ loggedIn: false });
    const legacy = JSON.stringify({ '2026-08-01': { 'team-a': ['emp-2'] } });
    localStorage.setItem('team_calendar_members_by_date_v2', legacy);
    mockFetch();

    renderLoader();
    await screen.findByTestId('probe');
    useClientStore.getState().addClient({ name: 'Visitante' });
    await new Promise((r) => setTimeout(r, 600)); // longer than the sync delay
    expect(writes).toEqual([]);
    expect(localStorage.getItem('team_calendar_members_by_date_v2')).toBe(legacy);
  });

  it('shows the API error and does not render the page', async () => {
    mockFetch('/api/tasks');
    renderLoader();
    expect(await screen.findByText('Banco indisponível')).toBeInTheDocument();
    expect(screen.queryByTestId('probe')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tentar novamente/ })).toBeInTheDocument();
  });
});
