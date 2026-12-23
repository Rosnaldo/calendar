import { flushNow, hasPendingChanges, markAllSynced, startSync, stopSync, type SyncFailure } from './sync';
import { useClientStore } from './useClientStore';
import { useEmployeeStore } from './useEmployeeStore';
import { useTaskStore } from './useTaskStore';
import { useTeamDayEmployeesStore } from './useTeamDayEmployeesStore';
import { useTeamDayEmployeesHistoryStore } from './useTeamDayEmployeesHistoryStore';
import { useHistoricalTaskStore } from './useHistoricalTaskStore';
import { useTeamStore } from './useTeamStore';
import type { Task } from '../types';

type Call = { method: string; path: string; body?: any };
let calls: Call[];
let respond: (call: Call) => { status: number; body?: unknown };

beforeEach(() => {
  calls = [];
  respond = () => ({ status: 200, body: {} });
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { method: init?.method ?? 'GET', path: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(call);
    const { status, body } = respond(call);
    return { ok: status < 400, status, json: async () => body } as Response;
  }) as typeof fetch;

  useTeamStore.getState().setTeams([{ id: 'team-1', name: 'Equipe 1', slug: 'equipe-1' }]);
  useClientStore.getState().setClients([
    { id: 'c1', name: 'Ana' },
    { id: 'c2', name: 'Bruno' },
  ]);
  useEmployeeStore.getState().setEmployees([{ id: 'e1', name: 'João' }]);
  useTaskStore.getState().setTasks([]);
  useTaskStore.getState().setRecurrentTasks([]);
  useTeamDayEmployeesStore.getState().replaceAllTeamDayEmployees({});
  useTeamDayEmployeesHistoryStore.getState().replaceAllTeamDayEmployeesHistory([]);
  markAllSynced();
});

afterEach(() => stopSync());

const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  teamId: 'team-1',
  clientId: 'c1',
  date: '2026-12-10',
  startHour: 8,
  duration: 2,
  employees: [],
  ...over,
});

it('sends only what changed: create, update and delete', async () => {
  useClientStore.getState().setClients([
    { id: 'c1', name: 'Ana Maria', phone: '' },
    { id: 'c3', name: 'Carla' },
  ]);

  await flushNow();

  expect(calls).toEqual(
    expect.arrayContaining([
      { method: 'PATCH', path: '/api/clients/c1', body: expect.objectContaining({ name: 'Ana Maria', phone: null }) },
      { method: 'POST', path: '/api/clients', body: expect.objectContaining({ id: 'c3', name: 'Carla' }) },
      { method: 'DELETE', path: '/api/clients/c2', body: undefined },
    ]),
  );
  expect(calls).toHaveLength(3);

  calls = [];
  await flushNow();
  expect(calls).toHaveLength(0); // nothing pending once saved
});

it('never sends history: it is only loaded, and written by the server when a month is closed', async () => {
  useTeamDayEmployeesHistoryStore.getState().replaceAllTeamDayEmployeesHistory([
    { date: '2026-12-09', teams: [{ slug: 'equipe-1', employees: [{ id: 'e1', name: 'João' }] }] },
  ]);
  useHistoricalTaskStore.getState().setHistoricalTasks([
    { id: 'h1', teamId: 'team-1', date: '2026-12-09', startHour: 8, duration: 1, employees: [] },
  ]);
  await flushNow();
  expect(calls).toEqual([]);
});

it('creates a client before the task that references it, and deletes the task first', async () => {
  useClientStore.getState().setClients([...useClientStore.getState().clients, { id: 'c9', name: 'Nova' }]);
  useTaskStore.getState().setTasks([task({ clientId: 'c9' })]);
  await flushNow();
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /api/clients', 'POST /api/tasks']);

  calls = [];
  useTaskStore.getState().setTasks([]);
  useClientStore.getState().setClients(useClientStore.getState().clients.filter((c) => c.id !== 'c9'));
  await flushNow();
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['DELETE /api/tasks/t1', 'DELETE /api/clients/c9']);
});

it('saves a roster per date with PUT, by team slug', async () => {
  useTeamDayEmployeesStore.getState().setTeamMembers('2026-12-10', 'team-1', ['e1', 'deleted-emp']);
  await flushNow();
  expect(calls).toEqual([
    { method: 'PUT', path: '/api/team-day-employees/2026-12-10', body: { teams: [{ slug: 'equipe-1', employees: [{ id: 'e1' }] }] } },
  ]);
});

it('treats deleting something already gone (404) as done', async () => {
  respond = (c) => (c.method === 'DELETE' ? { status: 404, body: { error: 'Cliente não encontrado' } } : { status: 200, body: {} });
  const onFailure = jest.fn();
  startSync({ onFailure });
  useClientStore.getState().setClients([{ id: 'c1', name: 'Ana' }]);
  await flushNow();
  expect(onFailure).not.toHaveBeenCalled();
});

it('reports failed saves and retries them on the next flush', async () => {
  respond = () => ({ status: 400, body: { error: 'E-mail inválido' } });
  const failures: SyncFailure[][] = [];
  startSync({ onFailure: (f) => failures.push(f) });

  useClientStore.getState().setClients([{ id: 'c1', name: 'Ana', email: 'x' }, { id: 'c2', name: 'Bruno' }]);
  await flushNow();
  expect(failures).toHaveLength(1);
  expect(failures[0][0]).toMatchObject({ collection: 'clients', key: 'c1', action: 'save' });
  expect((failures[0][0].error as Error).message).toBe('E-mail inválido');

  respond = () => ({ status: 200, body: {} });
  calls = [];
  await flushNow();
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['PATCH /api/clients/c1']);
});

it('waits for changes to settle before saving (debounce)', async () => {
  jest.useFakeTimers();
  try {
    startSync({ onFailure: jest.fn() });
    for (const hour of [8, 8.5, 9, 9.5]) {
      useTaskStore.getState().setTasks([task({ startHour: hour })]);
      jest.advanceTimersByTime(100);
    }
    expect(calls).toHaveLength(0);
    jest.advanceTimersByTime(400);
    await flushNow();
    expect(calls).toEqual([{ method: 'POST', path: '/api/tasks', body: expect.objectContaining({ startHour: 9.5 }) }]);
  } finally {
    jest.useRealTimers();
  }
});

it('reports which collections were saved, so their queries can be refetched', async () => {
  const onSynced = jest.fn();
  startSync({ onFailure: jest.fn(), onSynced });
  useClientStore.getState().setClients([{ id: 'c1', name: 'Ana Maria' }, { id: 'c2', name: 'Bruno' }]);
  useTaskStore.getState().setTasks([task()]);
  await flushNow();
  expect(onSynced).toHaveBeenCalledTimes(1);
  expect(onSynced.mock.calls[0][0].sort()).toEqual(['clients', 'tasks']);

  onSynced.mockClear();
  await flushNow();
  expect(onSynced).not.toHaveBeenCalled(); // nothing saved
});

it('does not report a round that failed (everything is reloaded instead)', async () => {
  respond = () => ({ status: 500, body: { error: 'boom' } });
  const onSynced = jest.fn();
  startSync({ onFailure: jest.fn(), onSynced });
  useClientStore.getState().setClients([{ id: 'c1', name: 'Ana Maria' }, { id: 'c2', name: 'Bruno' }]);
  await flushNow();
  expect(onSynced).not.toHaveBeenCalled();
});

it('tells whether a collection has changes not yet on the server', async () => {
  expect(hasPendingChanges('clients')).toBe(false);
  useClientStore.getState().setClients([{ id: 'c1', name: 'Ana Maria' }, { id: 'c2', name: 'Bruno' }]);
  expect(hasPendingChanges('clients')).toBe(true);
  expect(hasPendingChanges('tasks')).toBe(false);
  await flushNow();
  expect(hasPendingChanges('clients')).toBe(false);
});

describe('deletes the server may refuse', () => {
  beforeEach(() => {
    useTeamDayEmployeesStore.getState().replaceAllTeamDayEmployees({ '2026-12-10': { 'team-1': ['e1'] } });
    markAllSynced();
  });

  it('keeps the employee and the rosters when the server refuses', async () => {
    respond = () => ({ status: 409, body: { error: 'Este empregado está escalado' } });
    await expect(useEmployeeStore.getState().deleteEmployee('e1')).rejects.toThrow('Este empregado está escalado');
    await flushNow();
    expect(useEmployeeStore.getState().employees).toHaveLength(1);
    expect(calls).toEqual([{ method: 'DELETE', path: '/api/employees/e1', body: undefined }]);
  });

  it('saves pending changes before asking, and deletes only once', async () => {
    useTeamDayEmployeesStore.getState().setTeamMembers('2026-12-10', 'team-1', []);
    respond = ({ method }) => ({ status: method === 'DELETE' ? 204 : 200, body: {} });
    await useEmployeeStore.getState().deleteEmployee('e1');
    await flushNow();
    expect(useEmployeeStore.getState().employees).toEqual([]);
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'DELETE /api/team-day-employees/2026-12-10', // nobody left that day
      'DELETE /api/employees/e1',
    ]);
  });

  it('deleting a client leaves every task alone', async () => {
    useTaskStore.getState().setTasks([task({ id: 't1', clientId: 'c2' }), task({ id: 't2', clientId: null })]);
    markAllSynced();
    await useClientStore.getState().deleteClient('c1');
    await flushNow();
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['DELETE /api/clients/c1']);
  });
});

it('deleting a recurrence only updates it, ending it the day before, and deletes its later substitution tasks', async () => {
  useTaskStore.getState().setRecurrentTasks([
    {
      id: 'r1', teamId: 'team-1', clientId: 'c1', date: '2026-11-02', startHour: 8, duration: 2,
      isRecurrent: true, recurrenceType: 'semanal', recurrenceWeekdays: ['Monday' as never],
      exceptions: {
        substitutions: [{ id: 's1', taskId: 'sub-1', date: '2026-11-16' }, { id: 's2', taskId: 'sub-2', date: '2026-12-08' }],
        exclusions: [{ id: 'x1', date: '2026-11-09' }, { id: 'x2', date: '2026-12-14' }],
      },
    },
  ]);
  useTaskStore.getState().setTasks([
    task({ id: 'sub-1', date: '2026-11-16', isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: '2026-11-16' }),
    task({ id: 'sub-2', date: '2026-12-08', isSubstitutionTask: true, recurrentTaskId: 'r1', originalDate: '2026-12-08' }),
  ]);
  markAllSynced();

  useTaskStore.getState().deleteRecurrentTask('r1', '2026-12-08');
  await flushNow();

  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['PATCH /api/recurrent-tasks/r1', 'DELETE /api/tasks/sub-2']);
  expect(calls[0].body).toEqual(
    expect.objectContaining({
      limiteDate: '2026-12-07',
      validUntil: '2026-12-07',
      exceptions: {
        substitutions: [{ id: 's1', taskId: 'sub-1', date: '2026-11-16' }],
        exclusions: [{ id: 'x1', date: '2026-11-09' }],
      },
    }),
  );
  expect(useTaskStore.getState().recurrentTasks.map((r) => r.id)).toEqual(['r1']);
});

it('deleting a recurrence never moves an earlier end later', () => {
  useTaskStore.getState().setRecurrentTasks([
    { id: 'r1', teamId: 'team-1', date: '2026-11-02', startHour: 8, duration: 2, isRecurrent: true, recurrenceType: 'semanal', validUntil: '2026-11-30' },
  ]);
  useTaskStore.getState().deleteRecurrentTask('r1', '2026-12-08');
  expect(useTaskStore.getState().recurrentTasks[0].limiteDate).toBe('2026-11-30');
});
