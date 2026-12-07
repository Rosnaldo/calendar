import { flushNow, hasPendingChanges, markAllSynced, startSync, stopSync, type SyncFailure } from './sync';
import { useClientStore } from './useClientStore';
import { useEmployeeStore } from './useEmployeeStore';
import { useTaskStore } from './useTaskStore';
import { useTeamsPerDayStore } from './useTeamsPerDayStore';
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
  useTeamsPerDayStore.getState().replaceAllTeamsPerDay({});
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
  useTeamsPerDayStore.getState().setTeamMembers('2026-12-10', 'team-1', ['e1', 'deleted-emp']);
  await flushNow();
  expect(calls).toEqual([
    { method: 'PUT', path: '/api/teams-per-day/2026-12-10', body: { teams: [{ slug: 'equipe-1', employees: [{ id: 'e1' }] }] } },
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
