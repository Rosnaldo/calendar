import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import { TaskModalProvider, useTaskModal } from './TaskModalContext';
import { TaskProvider, useTask } from './TaskContext';
import { useTaskStore } from '../store/useTaskStore';
import { useAppDayStore } from '../store/useAppDayStore';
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
      useAppDayStore.setState({ selectedDate: '2026-07-17' });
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

  it('cria uma substituição num dia sem ocorrência da recorrência, como um dia adicional', () => {
    let task: any;
    function TestComponent() {
      task = useTask();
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

    const id = `substitution-${recurrentTaskId}-2026-07-18-abcde`;
    let result = false;
    act(() => {
      result = task.handleSaveTask({
        id,
        recurrentTaskId,
        isRecurrent: false,
        isSubstitutionTask: true,
        originalDate: '2026-07-18', // a Saturday: the recurrence is on Fridays
        date: '2026-07-18',
        teamId: 'team-1',
        startHour: 15.0,
        duration: 1.0,
        clientId: 'client-1',
        clientNotes: '',
      });
    });

    expect(result).toBe(true);
    expect(useTaskStore.getState().tasks.map((t) => t.id)).toEqual([id]);
    const parent = useTaskStore.getState().recurrentTasks.find((t) => t.id === recurrentTaskId);
    expect(parent?.exceptions?.substitutions).toEqual([expect.objectContaining({ date: '2026-07-18', taskId: id })]);
  });

  it('não exclui uma ocorrência num dia sem ocorrência da recorrência', () => {
    let task: any;
    function TestComponent() {
      task = useTask();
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

    act(() => task.handleDeleteTask(recurrentTaskId, '2026-07-18')); // a Saturday
    let parent = useTaskStore.getState().recurrentTasks.find((t) => t.id === recurrentTaskId);
    expect(parent?.exceptions?.exclusions ?? []).toEqual([]);

    act(() => task.handleDeleteTask(recurrentTaskId, '2026-07-24')); // a Friday
    parent = useTaskStore.getState().recurrentTasks.find((t) => t.id === recurrentTaskId);
    expect(parent?.exceptions?.exclusions?.map((e) => e.date)).toEqual(['2026-07-24']);
  });

  describe('regras de substituição criadas pela recorrência', () => {
    const renderTask = () => {
      let task: any;
      function TestComponent() {
        task = useTask();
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
      return () => task;
    };
    const parentOf = () => useTaskStore.getState().recurrentTasks[0];
    const substitutionTasks = () => useTaskStore.getState().tasks.filter((t) => t.isSubstitutionTask);
    const saveWith = (task: any, dates: string[], changes: Partial<RecurrentTask> = {}) => {
      const parent = parentOf();
      act(() => {
        task().handleSaveTask({
          ...parent,
          ...changes,
          exceptions: {
            ...parent.exceptions,
            substitutions: dates.map((date, i) => {
              const existing = parent.exceptions?.substitutions?.find((s) => s.date === date);
              return existing ?? { id: `sub-${i}`, taskId: '', date };
            }),
          },
        });
      });
    };

    it('uma regra num dia fora das ocorrências cria uma tarefa de substituição ligada à recorrência', () => {
      const task = renderTask();
      saveWith(task, ['2026-07-21']); // a Tuesday: the recurrence is on Fridays

      const parent = parentOf();
      const [substitution] = substitutionTasks();
      expect(substitution).toEqual(
        expect.objectContaining({
          isSubstitutionTask: true,
          recurrentTaskId: parent.id,
          date: '2026-07-21',
          originalDate: '2026-07-21',
          startHour: parent.startHour,
          duration: parent.duration,
          teamId: parent.teamId,
        })
      );
      expect(parent.exceptions?.substitutions).toEqual([expect.objectContaining({ date: '2026-07-21', taskId: substitution.id })]);
    });

    it('editar a recorrência mantém as tarefas ligadas a ela sem sobrescrever as suas opções, e remover a regra remove a tarefa', () => {
      const task = renderTask();
      saveWith(task, ['2026-07-21', '2026-07-22']);
      expect(substitutionTasks()).toHaveLength(2);

      // Another save (which gives the recurrence a new id) keeps them, pointing at it, with their own options
      saveWith(task, ['2026-07-21'], { startHour: 9 });
      const parent = parentOf();
      expect(parent.startHour).toBe(9);
      expect(substitutionTasks().map((t) => [t.date, t.recurrentTaskId, t.startHour])).toEqual([['2026-07-21', parent.id, 14.5]]);
    });

    it('editar a recorrência num dia só altera as ocorrências desse dia em diante', () => {
      const task = renderTask();
      saveWith(task, ['2026-07-24']); // already has its own card
      const own = substitutionTasks()[0];
      act(() => useAppDayStore.setState({ selectedDate: '2026-08-07' }));
      saveWith(task, ['2026-07-24'], { startHour: 9, teamId: 'team-2', clientNotes: 'Nova' });

      const parent = parentOf();
      expect(parent).toEqual(expect.objectContaining({ date: '2026-07-17', startFrom: '2026-08-07', startHour: 9, teamId: 'team-2' }));
      const subs = substitutionTasks().sort((a, b) => a.date.localeCompare(b.date));
      expect(subs.map((t) => [t.date, t.startHour, t.teamId, t.clientNotes, t.recurrentTaskId])).toEqual(
        ['2026-07-17', '2026-07-24', '2026-07-31'].map((d) => [d, 14.5, 'team-1', 'Limpeza semanal', parent.id])
      );
      expect(subs[1].id).toBe(own.id);
      expect(parent.exceptions?.substitutions?.map((s) => s.taskId)).toEqual(subs.map((t) => t.id));
    });

    it('excluir a tarefa de substituição remove a regra da recorrência', () => {
      const task = renderTask();
      saveWith(task, ['2026-07-21']);
      const [substitution] = substitutionTasks();

      act(() => task().handleDeleteTask(substitution.id));
      expect(substitutionTasks()).toEqual([]);
      expect(parentOf().exceptions?.substitutions).toEqual([]);
    });

    it('excluir a recorrência pede ao servidor para encerrá-la no dia visto, sem removê-la', () => {
      const task = renderTask();
      saveWith(task, ['2026-07-21']);
      const deleteRecurrentTask = jest.fn(() => Promise.resolve());
      useTaskStore.setState({ deleteRecurrentTask });
      const parent = parentOf();
      act(() => task().handleDeleteTask(parent.id));
      expect(deleteRecurrentTask).toHaveBeenCalledWith(parent.id, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
      expect(parentOf().id).toBe(parent.id);
      expect(substitutionTasks()).toHaveLength(1);
    });
  });
});
