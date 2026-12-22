import { useHistoricalTaskStore } from './useHistoricalTaskStore';

describe('useHistoricalTaskStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useHistoricalTaskStore.setState({ historicalTasks: [] });
  });

  it('creates a new historicalTask in store state without recording to localStorage', () => {
    const created = useHistoricalTaskStore.getState().createHistoricalTask({
      teamId: 'team-1',
      date: '2026-06-20',
      startHour: 8.5,
      duration: 2.0,
      client: { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
      clientNotes: 'Nova tarefa histórica',
      employees: [{ id: 'emp-1', name: 'Carlos Silva' }],
    });

    expect(created.id).toBeTruthy();
    expect(created.date).toBe('2026-06-20');
    expect(created.clientNotes).toBe('Nova tarefa histórica');

    const state = useHistoricalTaskStore.getState().historicalTasks;
    expect(state).toHaveLength(1);
    expect(state[0]).toEqual(created);

    expect(localStorage.getItem('team_calendar_history_v2')).toBeNull();
  });

  it('edits an existing historicalTask in store state without recording to localStorage', () => {
    const initial = useHistoricalTaskStore.getState().createHistoricalTask({
      id: 'hist-edit-1',
      teamId: 'team-1',
      date: '2026-06-21',
      startHour: 9.0,
      duration: 1.5,
      client: { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
      clientNotes: 'Antes da edição',
      employees: [],
    });

    const edited = useHistoricalTaskStore.getState().editHistoricalTask(initial.id, {
      teamId: 'team-2',
      startHour: 13.0,
      duration: 3.0,
      clientNotes: 'Depois da edição',
      employees: [{ id: 'emp-2', name: 'Ana Paula' }],
    });

    expect(edited).not.toBeNull();
    expect(edited?.id).toBe('hist-edit-1');
    expect(edited?.teamId).toBe('team-2');
    expect(edited?.startHour).toBe(13.0);
    expect(edited?.duration).toBe(3.0);
    expect(edited?.clientNotes).toBe('Depois da edição');
    expect(edited?.employees).toEqual([{ id: 'emp-2', name: 'Ana Paula' }]);

    const state = useHistoricalTaskStore.getState().historicalTasks;
    expect(state).toHaveLength(1);
    expect(state[0].teamId).toBe('team-2');
    expect(state[0].clientNotes).toBe('Depois da edição');

    expect(localStorage.getItem('team_calendar_history_v2')).toBeNull();
  });

  it('returns null when editing a non-existent historicalTask id', () => {
    const result = useHistoricalTaskStore.getState().editHistoricalTask('missing-id', {
      clientNotes: 'Sem efeito',
    });
    expect(result).toBeNull();
  });

  it('deletes a historicalTask in store state without recording to localStorage', () => {
    useHistoricalTaskStore.getState().createHistoricalTask({
      id: 'hist-del-1',
      teamId: 'team-1',
      date: '2026-06-22',
      startHour: 10.0,
      duration: 1.0,
      client: { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
      employees: [],
    });

    useHistoricalTaskStore.getState().deleteHistoricalTask('hist-del-1');
    expect(useHistoricalTaskStore.getState().historicalTasks).toHaveLength(0);
    expect(localStorage.getItem('team_calendar_history_v2')).toBeNull();
  });
});
