import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import { CalendarProvider, useCalendar } from './CalendarContext';
import { useTaskStore } from '../store/useTaskStore';
import { Task, RecurrentTask, Weekday } from '../types';

describe('CalendarContext - Teste de Drag/Drop e Resize para Tarefa Única e Recorrente', () => {
  const uniqueTaskId = 'task-unique-123';
  const recurrentTaskId = 'task-recurrent-456';

  beforeEach(() => {
    localStorage.clear();

    act(() => {
      useTaskStore.setState({
        tasks: [
          {
            id: uniqueTaskId,
            teamId: 'team-1',
            date: '2026-07-01',
            startHour: 10.0,
            duration: 2.0,
            clientId: 'client-1',
            clientNotes: 'Tarefa única de limpeza',
            isRecurrent: false,
            employees: [],
          } as Task
        ],
        recurrentTasks: [
          {
            id: recurrentTaskId,
            teamId: 'team-2',
            date: '2026-07-01',
            startHour: 14.0,
            duration: 2.0,
            clientId: 'client-2',
            clientNotes: 'Tarefa recorrente de limpeza',
            isRecurrent: true,
            recurrenceType: 'semanal',
            recurrenceWeekdays: [Weekday.Wednesday],
            employees: [],
            exceptions: {
              substitutions: []
            }
          } as RecurrentTask
        ]
      });
    });
  });

  it('ao arrastar e soltar (drag & drop) uma tarefa única, deve editar a tarefa diretamente sem abrir o Choice Modal', () => {
    let contextValue: any;

    function TestComponent() {
      contextValue = useCalendar();
      return null;
    }

    render(
      <AppProvider>
        <CalendarProvider>
          <TestComponent />
        </CalendarProvider>
      </AppProvider>
    );

    // Mock drag start of unique task
    act(() => {
      contextValue.setDraggingTask(contextValue.filteredTasksForDay.find((t: Task) => t.id === uniqueTaskId));
    });

    // Mock drag over values (e.g. snapped hour = 12.0)
    act(() => {
      contextValue.setDragOverTeamId('team-2');
      contextValue.setDragOverHour(12.0);
    });

    // Mock dropping row
    act(() => {
      const mockEvent = { preventDefault: jest.fn() } as any;
      contextValue.handleDropRow(mockEvent, 'team-2');
    });

    // Verify task updated directly in store and state
    const updatedTasks = useTaskStore.getState().tasks;
    const task = updatedTasks.find(t => t.id === uniqueTaskId);
    expect(task).toBeDefined();
    expect(task?.teamId).toBe('team-2');
    expect(task?.startHour).toBe(12.0);

    // Choice modal should NOT be open
    expect(contextValue.isChoiceModalOpen).toBe(false);
  });

  it('ao arrastar e soltar (drag & drop) uma tarefa recorrente, deve abrir o Choice Modal para perguntar', () => {
    let contextValue: any;

    function TestComponent() {
      contextValue = useCalendar();
      return null;
    }

    render(
      <AppProvider>
        <CalendarProvider>
          <TestComponent />
        </CalendarProvider>
      </AppProvider>
    );

    // Mock drag start of recurrent task
    act(() => {
      contextValue.setDraggingTask(contextValue.filteredTasksForDay.find((t: Task) => t.id === recurrentTaskId));
    });

    // Mock drag over values (e.g. snapped hour = 16.0)
    act(() => {
      contextValue.setDragOverTeamId('team-1');
      contextValue.setDragOverHour(16.0);
    });

    // Mock dropping row
    act(() => {
      const mockEvent = { preventDefault: jest.fn() } as any;
      contextValue.handleDropRow(mockEvent, 'team-1');
    });

    // Choice modal SHOULD be open
    expect(contextValue.isChoiceModalOpen).toBe(true);
    expect(contextValue.choiceModalAction).toBe('drag');
    expect(contextValue.choiceModalTask?.id).toBe(recurrentTaskId);
  });
});
