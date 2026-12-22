import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import {
  HistoricalTaskProvider,
  useHistoricalTask,
  HistoricalTaskContextType,
} from './HistoricalTaskContext';
import {
  HistoricalTaskModalProvider,
  useHistoricalTaskModal,
  HistoricalTaskModalContextType,
} from './HistoricalTaskModalContext';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { TaskHistory } from '../types';

describe('HistoricalTaskContext', () => {
  const sampleTask: TaskHistory = {
    id: 'hist-ctx-1',
    teamId: 'team-1',
    date: '2026-06-20',
    startHour: 9.0,
    duration: 2.0,
    client: { id: 'client-1', name: 'Maria Oliveira', address: 'Rua A, 10' },
    clientNotes: 'Limpeza inicial',
    isRecurrent: false,
    employees: [{ id: 'emp-1', name: 'Carlos Silva' }],
  };

  beforeEach(() => {
    localStorage.clear();
    act(() => {
      useHistoricalTaskStore.setState({ historicalTasks: [sampleTask] });
    });
  });

  function setup() {
    let contextValue!: HistoricalTaskContextType;

    function TestConsumer() {
      contextValue = useHistoricalTask();
      return null;
    }

    render(
      <AppProvider>
        <HistoricalTaskProvider>
          <TestConsumer />
        </HistoricalTaskProvider>
      </AppProvider>
    );

    return {
      getContext: () => contextValue,
    };
  }

  it('HistoricalTaskContext não deve expor estados de modal', () => {
    const { getContext } = setup();
    const value = getContext() as unknown as Record<string, unknown>;

    expect(value.isHistoricalModalOpen).toBeUndefined();
    expect(value.historicalEditTask).toBeUndefined();
    expect(value.openHistoricalEditModal).toBeUndefined();
    expect(value.closeHistoricalEditModal).toBeUndefined();
  });

  it('deve abrir e fechar o modal de edição centralizado no HistoricalTaskModalContext', () => {
    let modalValue!: HistoricalTaskModalContextType;
    function ModalConsumer() {
      modalValue = useHistoricalTaskModal();
      return null;
    }
    render(
      <HistoricalTaskModalProvider>
        <ModalConsumer />
      </HistoricalTaskModalProvider>
    );
    const getContext = () => modalValue;

    expect(getContext().isHistoricalModalOpen).toBe(false);
    expect(getContext().historicalEditTask).toBeNull();

    act(() => {
      getContext().openHistoricalEditModal(sampleTask);
    });

    expect(getContext().isHistoricalModalOpen).toBe(true);
    expect(getContext().historicalEditTask?.id).toBe(sampleTask.id);

    act(() => {
      getContext().closeHistoricalEditModal();
    });

    expect(getContext().isHistoricalModalOpen).toBe(false);
    expect(getContext().historicalEditTask).toBeNull();
  });

  it('deve criar, editar e excluir historicalTasks através do HistoricalTaskContext', () => {
    const { getContext } = setup();

    let created = false;
    act(() => {
      created = getContext().handleSaveHistoricalTask({
        id: 'hist-ctx-2',
        teamId: 'team-2',
        date: '2026-06-20',
        startHour: 13.0,
        duration: 1.5,
        client: { id: 'client-2', name: 'João Santos' },
        clientNotes: 'Nova tarefa histórica',
        isRecurrent: false,
        employees: [{ id: 'emp-2', name: 'Ana Paula' }],
      });
    });

    expect(created).toBe(true);
    expect(getContext().historicalTasks).toHaveLength(2);
    expect(useHistoricalTaskStore.getState().historicalTasks.find((t) => t.id === 'hist-ctx-2')?.clientNotes).toBe(
      'Nova tarefa histórica'
    );

    let edited = false;
    act(() => {
      edited = getContext().handleSaveHistoricalTask({
        ...sampleTask,
        teamId: 'team-2',
        startHour: 10.0,
        duration: 3.0,
        clientNotes: 'Limpeza editada',
      });
    });

    expect(edited).toBe(true);
    const updatedTask = useHistoricalTaskStore.getState().historicalTasks.find((t) => t.id === sampleTask.id);
    expect(updatedTask?.teamId).toBe('team-2');
    expect(updatedTask?.startHour).toBe(10.0);
    expect(updatedTask?.duration).toBe(3.0);
    expect(updatedTask?.clientNotes).toBe('Limpeza editada');

    act(() => {
      getContext().handleDeleteHistoricalTask('hist-ctx-2');
    });

    expect(useHistoricalTaskStore.getState().historicalTasks).toHaveLength(1);
    expect(useHistoricalTaskStore.getState().historicalTasks[0].id).toBe(sampleTask.id);
  });

  it('deve bloquear salvamento quando houver conflito de funcionário em outra equipe no mesmo horário', () => {
    const { getContext } = setup();

    let saved = true;
    act(() => {
      saved = getContext().createHistoricalTask({
        id: 'hist-ctx-conflict',
        teamId: 'team-2',
        date: '2026-06-20',
        startHour: 9.5,
        duration: 1.5,
        client: { id: 'client-2', name: 'João Santos' },
        clientNotes: 'Conflito de horário',
        isRecurrent: false,
        employees: [{ id: 'emp-1', name: 'Carlos Silva' }],
      });
    });

    expect(saved).toBe(false);
    expect(useHistoricalTaskStore.getState().historicalTasks).toHaveLength(1);
  });

  it('deve lançar erro quando useHistoricalTask for usado fora do HistoricalTaskProvider', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    function InvalidConsumer() {
      useHistoricalTask();
      return null;
    }

    expect(() => render(<InvalidConsumer />)).toThrow(
      'useHistoricalTask must be used within a HistoricalTaskProvider'
    );

    consoleSpy.mockRestore();
  });
});
