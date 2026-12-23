import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import { CalendarProvider, useCalendar } from './CalendarContext';
import { useTaskStore } from '../store/useTaskStore';
import { Task, RecurrentTask, Weekday } from '../types';
import { useClosedMonthStore } from '../store/useClosedMonthStore';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';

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

  const renderCalendar = () => {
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
    return () => contextValue;
  };
  const substitutions = () => useTaskStore.getState().tasks.filter((t) => t.isSubstitutionTask);
  const parent = () => useTaskStore.getState().recurrentTasks.find((t) => t.id === recurrentTaskId)!;
  const dragTo = (ctx: () => any, taskId: string, teamId: string, hour: number) => {
    act(() => ctx().setDraggingTask(ctx().filteredTasksForDay.find((t: Task) => t.id === taskId)));
    act(() => {
      ctx().setDragOverTeamId(teamId);
      ctx().setDragOverHour(hour);
    });
    act(() => ctx().handleDropRow({ preventDefault: jest.fn() } as any, teamId));
  };
  const resizeBottom = (ctx: () => any, taskId: string, steps: number) => {
    const task = ctx().filteredTasksForDay.find((t: Task) => t.id === taskId);
    act(() => ctx().handleResizeStart({ stopPropagation: jest.fn(), preventDefault: jest.fn(), clientY: 0 } as any, task, 'bottom'));
    act(() => {
      window.dispatchEvent(new MouseEvent('pointermove', { clientY: steps * 24 }));
    });
    act(() => {
      window.dispatchEvent(new MouseEvent('pointerup', { clientY: steps * 24 }));
    });
  };

  it('ao arrastar e soltar uma tarefa recorrente, sem perguntar, só a ocorrência do dia muda, por uma substituição', () => {
    const ctx = renderCalendar();
    dragTo(ctx, recurrentTaskId, 'team-1', 16.0);

    expect(ctx().isChoiceModalOpen).toBe(false);
    const [substitution] = substitutions();
    expect(substitution).toEqual(
      expect.objectContaining({ recurrentTaskId, date: '2026-07-01', originalDate: '2026-07-01', teamId: 'team-1', startHour: 16.0 })
    );
    expect(parent()).toEqual(expect.objectContaining({ teamId: 'team-2', startHour: 14.0 }));
    expect(parent().exceptions?.substitutions).toEqual([expect.objectContaining({ date: '2026-07-01', taskId: substitution.id })]);

    // Dragging it again moves that substitution, without creating another
    dragTo(ctx, substitution.id, 'team-2', 9.0);
    expect(ctx().isChoiceModalOpen).toBe(false);
    expect(substitutions()).toEqual([expect.objectContaining({ id: substitution.id, teamId: 'team-2', startHour: 9.0 })]);
  });

  it('ao redimensionar uma tarefa recorrente, sem perguntar, só a ocorrência do dia muda, por uma substituição', () => {
    const ctx = renderCalendar();
    resizeBottom(ctx, recurrentTaskId, 2); // +1h

    expect(ctx().isChoiceModalOpen).toBe(false);
    const [substitution] = substitutions();
    expect(substitution).toEqual(
      expect.objectContaining({ recurrentTaskId, originalDate: '2026-07-01', startHour: 14.0, duration: 3.0 })
    );
    expect(parent().duration).toBe(2.0);

    // Resizing it again changes that substitution
    resizeBottom(ctx, substitution.id, -2); // -1h
    expect(ctx().isChoiceModalOpen).toBe(false);
    expect(substitutions()).toEqual([expect.objectContaining({ id: substitution.id, duration: 2.0 })]);
    expect(parent().duration).toBe(2.0);
  });
});

describe('CalendarContext - dia de mês fechado', () => {
  it('não edita nada: só mostra o histórico', () => {
    act(() => {
      useClosedMonthStore.getState().setClosedMonths([{ id: 'closed-month-2026-07', year: '2026', month: '07' }]);
      useHistoricalTaskStore.getState().setHistoricalTasks([
        { id: 'hist-1', teamId: 'team-1', date: '2026-07-01', startHour: 8, duration: 2, isRecurrent: false, employees: [] },
      ]);
      useTaskStore.setState({
        tasks: [{ id: 'live-1', teamId: 'team-1', date: '2026-07-01', startHour: 10, duration: 1, clientId: 'client-1', employees: [] } as Task],
        recurrentTasks: [],
      });
    });
    let ctx: any;
    function TestComponent() {
      ctx = useCalendar();
      return null;
    }
    render(
      <AppProvider>
        <CalendarProvider>
          <TestComponent />
        </CalendarProvider>
      </AppProvider>
    );

    expect(ctx.selectedDate).toBe('2026-07-01');
    expect(ctx.isDayConcluded).toBe(true);
    expect(ctx.filteredTasksForDay.map((t: Task) => t.id)).toEqual(['hist-1']);

    // Clicking a card, a row or dragging does nothing
    act(() => ctx.triggerEditTask(ctx.filteredTasksForDay[0]));
    act(() => ctx.triggerNewTaskOnRow('team-1', 9));
    expect(ctx.isChoiceModalOpen || ctx.isSingleModalOpen || ctx.isModalOpen || ctx.isCreateChoiceModalOpen).toBe(false);
    act(() => ctx.handleDragStart({ dataTransfer: null } as any, ctx.filteredTasksForDay[0]));
    expect(ctx.draggingTask).toBeNull();

    // Saving a task on that day is refused too
    let saved = true;
    act(() => {
      saved = ctx.handleSaveTask({ teamId: 'team-1', date: '2026-07-02', startHour: 9, duration: 1, clientId: 'client-1' });
    });
    expect(saved).toBe(false);
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual(['live-1']);

    act(() => useClosedMonthStore.getState().setClosedMonths([]));
  });
});
