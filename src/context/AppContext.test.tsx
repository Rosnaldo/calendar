import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import { TaskModalProvider, useTaskModal } from './TaskModalContext';
import { TaskProvider, useTask } from './TaskContext';
import { useTaskStore } from '../store/useTaskStore';
import { RecurrentTask, Task, Weekday } from '../types';
import { getTaskColor } from '../utils';

describe('AppContext - Teste de Edição Singular de RecurrentTask', () => {
  const recurrentTaskId = 'task-recurrent-semanal-17';
  
  // Set up a clean initial state in the store before each test
  beforeEach(() => {
    // We clear localStorage to start with a clean state or use the store's APIs
    localStorage.clear();
    
    // Set initial store state with a recurrent task
    act(() => {
      useTaskStore.setState({
        tasks: [],
        recurrentTasks: [
          {
            id: recurrentTaskId,
            teamId: 'team-1',
            date: '2026-07-17',
            startHour: 14.5,
            duration: 2.5,
            clientId: 'client-1',
            clientNotes: 'Limpeza semanal',
            isRecurrent: true,
            recurrenceType: 'semanal',
            recurrenceWeekdays: [Weekday.Friday],
            exceptions: {
              substitutions: []
            }
          } as RecurrentTask
        ]
      });
    });
  });

  it('ao editar um recurrenttask de forma singular um substitution será adicionado ao recurrenttask e uma task substituta será criada e vinculada à recurrenttask', () => {
    let contextValue: any;

    // Helper component to grab the context values
    function TestComponent() {
      contextValue = useTask();
      return null;
    }

    render(
      <AppProvider>
        <TaskModalProvider>
          <TaskProvider>
            <TestComponent />
          </TaskProvider>
        </TaskModalProvider>
      </AppProvider>
    );

    // Verify initial state loaded from store
    expect(contextValue.tasks).toBeDefined();
    // In our AppContext initializer, we filter/separate tasks and recurrentTasks.
    // The AppContext.tsx separate them: 
    // tasks contains non-recurrent tasks, while recurrentTasks are separated.
    // However, when we edit a recurrentTask singularly, we submit a taskData to handleSaveTask.
    
    // Simulate what TaskEditChoiceModal and SingleTaskModal do now:
    // They prepare taskData where:
    // - id is a unique ID (not the parent's ID)
    // - recurrentTaskId is set to the parent task ID
    // - isRecurrent is false
    // - isSubstitutionTask is true
    // - originalDate is the selected instance date (e.g. "2026-07-17")
    // - date is the new date of this instance (e.g. rescheduled to "2026-07-18" or kept same)
    const customSubstitutionId = `substitution-${recurrentTaskId}-2026-07-17-abcde`;
    const taskData: any = {
      id: customSubstitutionId,
      recurrentTaskId: recurrentTaskId,
      isRecurrent: false,
      isSubstitutionTask: true,
      originalDate: '2026-07-17',
      date: '2026-07-17', // Kept same or could be different, e.g. "2026-07-17"
      teamId: 'team-1',
      startHour: 15.0, // Modified start hour
      duration: 2.5,
      clientId: 'client-1',
      clientNotes: 'Limpeza semanal - Modificada singularmente'
    };

    let result = false;
    act(() => {
      result = contextValue.handleSaveTask(taskData);
    });

    expect(result).toBe(true);

    // Verify the state after save:
    // 1. The original recurrent task must have a new substitution in its exceptions list.
    const updatedRecurrentTasks = useTaskStore.getState().recurrentTasks;
    const parentTask = updatedRecurrentTasks.find(t => t.id === recurrentTaskId);
    expect(parentTask).toBeDefined();
    expect(parentTask?.exceptions?.substitutions).toBeDefined();
    expect(parentTask?.exceptions?.substitutions?.length).toBe(1);
    expect(parentTask?.exceptions?.substitutions?.[0]).toEqual(
      expect.objectContaining({
        date: '2026-07-17',
        taskId: customSubstitutionId
      })
    );

    // 2. A new substitution task must be created in the tasks list.
    const updatedTasks = useTaskStore.getState().tasks;
    const substitutionTask = updatedTasks.find(t => t.isSubstitutionTask && t.recurrentTaskId === recurrentTaskId);
    expect(substitutionTask).toBeDefined();
    expect(substitutionTask?.id).toBe(customSubstitutionId);
    expect(substitutionTask?.originalDate).toBe('2026-07-17');
    expect(substitutionTask?.date).toBe('2026-07-17');
    expect(substitutionTask?.startHour).toBe(15.0); // Verifies the updated hour is saved
    expect(substitutionTask?.clientNotes).toBe('Limpeza semanal - Modificada singularmente');

    // 3. Deleting the substitution task should remove it and clean parent substitutions
    act(() => {
      contextValue.handleDeleteTask(customSubstitutionId);
    });

    const tasksAfterDelete = useTaskStore.getState().tasks;
    expect(tasksAfterDelete.find(t => t.id === customSubstitutionId)).toBeUndefined();

    const parentAfterDelete = useTaskStore.getState().recurrentTasks.find(t => t.id === recurrentTaskId);
    expect(parentAfterDelete?.exceptions?.substitutions?.find(s => s.taskId === customSubstitutionId)).toBeUndefined();
  });

  it('um card de substituição abre como o da recorrência, com as opções fixas da substituição', () => {
    let task: any;
    let modal: any;
    function TestComponent() {
      task = useTask();
      modal = useTaskModal();
      return null;
    }
    render(
      <AppProvider>
        <TaskModalProvider>
          <TaskProvider>
            <TestComponent />
          </TaskProvider>
        </TaskModalProvider>
      </AppProvider>
    );

    const substitutionId = `substitution-${recurrentTaskId}-2026-07-17-abcde`;
    act(() => {
      task.handleSaveTask({
        id: substitutionId,
        recurrentTaskId,
        isRecurrent: false,
        isSubstitutionTask: true,
        originalDate: '2026-07-17',
        date: '2026-07-17',
        teamId: 'team-1',
        startHour: 15.0,
        duration: 1.0,
        clientId: 'client-1',
        clientNotes: '',
      });
    });
    const substitution = useTaskStore.getState().tasks.find((t) => t.id === substitutionId) as Task;
    const parent = useTaskStore.getState().recurrentTasks.find((t) => t.id === recurrentTaskId)!;

    // Colored as its weekly recurrence, not as a one-off task
    expect(getTaskColor(substitution, parent)).toBe('emerald');

    // Click: the choice between this occurrence and all of them, holding the substitution's hour
    act(() => modal.triggerEditTask(substitution));
    expect(modal.isChoiceModalOpen).toBe(true);
    expect(modal.isSingleModalOpen).toBe(false);
    expect(modal.choiceModalTask.startHour).toBe(15.0);

    // "All occurrences" edits the recurrent task
    act(() => task.handleChoiceSelect('recurrent'));
    expect(modal.isModalOpen).toBe(true);
    expect(modal.modalEditTask.id).toBe(recurrentTaskId);

    // "This occurrence" edits the existing substitution
    act(() => modal.triggerEditTask(substitution));
    act(() => task.handleChoiceSelect('single'));
    expect(modal.isSingleModalOpen).toBe(true);
    expect(modal.modalEditTask.id).toBe(substitutionId);
    expect(modal.modalEditTask.startHour).toBe(15.0);
  });
});
