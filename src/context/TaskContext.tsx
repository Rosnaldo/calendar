import React, { createContext, useContext } from 'react';
import { useApp } from './AppContext';
import { PendingChange, PendingDragDetails, PendingResizeDetails, useTaskModal } from './TaskModalContext';
import { AnyTask, Employee, ExclusionRule, RecurrentTask, Task } from '../types';
import { formatFriendlyDate, formatHour, isRecurrenceOccurrence, isTaskOnDate, recurrenceStart } from '../utils';
import { useTaskStore } from '../store/useTaskStore';
import { nextOccurrenceAfter } from '../lib/closedMonths';
import { previousDay } from '../lib/dayClosing';
import { editRecurrenceFrom } from '../lib/pastOccurrences';
import { pushToast, resolveTaskName, resolveTeamMembersForDate, ToastMessage } from './appHelpers';

/**
 * Keeps the substitution tasks of `r` in step with its substitution rules: one task per rule.
 * Tasks whose rule is gone are removed; missing ones are created with the recurrence's team,
 * hours, client and notes. Existing ones keep their own options: recurrence and substitutions
 * are independent. Each rule gets its task's id.
 */
export function syncSubstitutionTasks(list: AnyTask[], r: RecurrentTask): AnyTask[] {
  const rules = r.exceptions?.substitutions ?? [];
  const dates = new Set(rules.map((s) => s.date));
  const isOwn = (t: AnyTask) => !!t.isSubstitutionTask && t.recurrentTaskId === r.id;

  const result = list.filter((t) => !(isOwn(t) && !dates.has(t.originalDate!)));
  for (const rule of rules) {
    const existing = result.find((t) => isOwn(t) && t.originalDate === rule.date);
    if (existing) {
      rule.taskId = existing.id;
      continue;
    }
    const id = `substitution-${r.id}-${rule.date}-${Math.random().toString(36).substr(2, 5)}`;
    rule.taskId = id;
    result.push({
      id,
      teamId: r.teamId,
      date: rule.date,
      startHour: r.startHour,
      duration: r.duration,
      clientId: r.clientId,
      clientNotes: r.clientNotes,
      isSubstitutionTask: true,
      recurrentTaskId: r.id,
      originalDate: rule.date,
      isRecurrent: false,
      employees: [], // the whole team of the day
    } as Task);
  }
  return result;
}

export interface TaskContextType {
  tasks: AnyTask[];
  setTasks: React.Dispatch<React.SetStateAction<AnyTask[]>>;
  exceptRecurrentTasks: ExclusionRule[];
  setExceptRecurrentTasks: React.Dispatch<React.SetStateAction<ExclusionRule[]>>;

  // Actions
  handleChoiceSelect: (choice: 'single' | 'recurrent') => void;
  /** Moves only this day's task to another team or hour; false if refused (employee conflict). */
  rescheduleOccurrence: (details: PendingDragDetails) => boolean;
  /** Changes only this day's task's hours; false if refused (employee conflict). */
  resizeOccurrence: (details: PendingResizeDetails) => boolean;
  handleSaveTask: (
    taskData: Omit<Task, 'id' | 'employees'> & { id?: string; employees?: Employee[] },
    exceptionDates?: string[]
  ) => boolean;
  handleDeleteTask: (id: string, onlyThisDate?: string) => void;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export function TaskProvider({ children }: { children: React.ReactNode }) {
  const {
    tasks = [],
    setTasks = () => {},
    exceptRecurrentTasks = [],
    setExceptRecurrentTasks = () => {},
    employees = [],
    teams = [],
    clients = [],
    teamDayEmployeesHistory = [],
    teamMembersByDate = {},
    isDateClosed = () => false,
    selectedDate = '',
    setToasts = () => {},
    setToastLogs = () => {},
  } = useApp();

  const addToast = (type: ToastMessage['type'], title: string, description: string) =>
    pushToast(setToasts, setToastLogs, type, title, description);

  const getTaskName = (t: Partial<Task> | null) => resolveTaskName(t, clients);

  const getTeamMembersForDate = (date: string, teamId: string): string[] =>
    resolveTeamMembersForDate(date, teamId, {
      isDateClosed,
      teams,
      teamDayEmployeesHistory,
      teamMembersByDate,
    });

  // Task Operations Handlers
  const handleSaveTask = (
    taskData: Omit<Task, 'id' | 'employees'> & { id?: string; employees?: Employee[] },
    exceptionDates?: string[]
  ): boolean => {
    // Editing a recurrence applies from the day being viewed on: the occurrences before it are
    // kept as substitutions with the previous options.
    const editedRecurrence = taskData.isRecurrent
      ? (tasks.find((t) => t.id === taskData.id && (t as RecurrentTask).isRecurrent) as RecurrentTask | undefined)
      : undefined;
    let frozenTasks: Task[] = [];
    if (editedRecurrence) {
      const edit = editRecurrenceFrom(editedRecurrence, taskData as RecurrentTask, selectedDate, isDateClosed);
      if (!edit) {
        addToast('error', 'Data Limite Inválida', `A data limite não pode ser anterior à data de referência (${formatFriendlyDate(selectedDate)}).`);
        return false;
      }
      const { recurrence } = edit;
      frozenTasks = edit.frozenTasks;
      taskData = { ...taskData, ...recurrence, employees: taskData.employees };
      exceptionDates = exceptionDates?.filter((d) => recurrence.exceptions?.exclusions?.some((e) => e.date === d));
    }

    // Tasks live only in open months: a closed month holds history, which is not edited.
    const changedDate = taskData.isSubstitutionTask && taskData.originalDate
      ? taskData.originalDate
      : taskData.isRecurrent
        ? recurrenceStart(taskData as RecurrentTask)
        : taskData.date;
    if (isDateClosed(changedDate)) {
      addToast('error', 'Mês Fechado', `O dia ${formatFriendlyDate(changedDate)} está num mês fechado e não pode ser alterado.`);
      return false;
    }
    // A substitution replaces an existing occurrence: it always stays on that occurrence's date.
    if (taskData.isSubstitutionTask && taskData.originalDate) {
      taskData = { ...taskData, date: taskData.originalDate };
    }
    const isNewSubstitution = !!(
      taskData.isSubstitutionTask &&
      taskData.recurrentTaskId &&
      taskData.originalDate &&
      (taskData.id === taskData.recurrentTaskId || !tasks.some(t => t.id === taskData.id))
    );
    const isEditing = !!taskData.id && !isNewSubstitution;

    // A substitution belongs to an existing recurrence (on any day: see SubstitutionRule).
    if (isNewSubstitution && !tasks.some((t) => t.id === taskData.recurrentTaskId && (t as RecurrentTask).isRecurrent)) {
      addToast('error', 'Substituição Inválida', 'A tarefa recorrente desta substituição não foi encontrada.');
      return false;
    }
    
    let finalTaskId = isNewSubstitution 
      ? (taskData.id && taskData.id.startsWith('substitution-')
          ? taskData.id
          : `substitution-${taskData.recurrentTaskId}-${taskData.originalDate}-${Math.random().toString(36).substr(2, 5)}`)
      : (taskData.id || 'task-' + Math.random().toString(36).substr(2, 9));
    // An edited recurrence is saved under a new id, in place of the old one.
    const isSplitting = isEditing && !!editedRecurrence;
    const oldTaskId = isSplitting ? editedRecurrence.id : '';
    if (isSplitting) finalTaskId = 'task-' + Math.random().toString(36).substr(2, 9);

    const uniqueExceptionDates = exceptionDates ? Array.from(new Set(exceptionDates)) : undefined;

    let updatedExceptions = uniqueExceptionDates 
      ? [
          ...(exceptRecurrentTasks as any[]).filter(exc => exc.recurrentTaskId !== finalTaskId),
          ...uniqueExceptionDates.map(d => ({
            id: 'exc-' + Math.random().toString(36).substr(2, 9),
            recurrentTaskId: finalTaskId,
            date: d
          } as any))
        ]
      : exceptRecurrentTasks;

    if (isNewSubstitution) {
      updatedExceptions = [
        ...updatedExceptions,
        {
          id: 'temp-exc-' + Math.random().toString(36).substr(2, 5),
          recurrentTaskId: taskData.recurrentTaskId!,
          date: taskData.originalDate!
        } as any
      ];
    }

    const assignedTeamId = taskData.teamId;
    const isRec = taskData.isRecurrent;
    // The day checked for conflicts: a recurrence's first occurrence.
    const checkedDate = isRec
      ? nextOccurrenceAfter(taskData as RecurrentTask, previousDay(recurrenceStart(taskData as RecurrentTask))) ?? taskData.date
      : taskData.date;
    let taskEmployees: Employee[] = taskData.employees || [];

    if (isRec) {
      if (assignedTeamId) {
        const empIds = getTeamMembersForDate(checkedDate, assignedTeamId);
        taskEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      }
    } else {
      if ((!taskData.employees || taskData.employees.length === 0) && assignedTeamId) {
        const empIds = getTeamMembersForDate(checkedDate, assignedTeamId);
        taskEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      }
    }

    // Check for employee conflict: do not allow two overlapping tasks to have the same employee.
    const startA = taskData.startHour;
    const endA = taskData.startHour + taskData.duration;
    
    // Get all other tasks on the same date (excluding this saved task)
    const otherTasksOnDay = tasks.filter(t => 
      isTaskOnDate(t, checkedDate, updatedExceptions) && 
      t.id !== (isNewSubstitution ? undefined : taskData.id)
    );

    for (const existingTask of otherTasksOnDay) {
      // Bypass employee conflict if overlapping tasks are assigned to the SAME team
      if (existingTask.teamId && existingTask.teamId === taskData.teamId) {
        continue;
      }

      const startB = existingTask.startHour;
      const endB = existingTask.startHour + existingTask.duration;
      const overlapsInTime = startA < endB && startB < endA;

      if (overlapsInTime) {
        // Resolve existingTask employees
        let existingEmployees: Employee[] = [];
        if (existingTask.teamId) {
          const isRecExisting = (existingTask as any).isRecurrent;
          if (!isRecExisting && existingTask.employees && existingTask.employees.length > 0) {
            existingEmployees = existingTask.employees;
          } else {
            const empIds = getTeamMembersForDate(checkedDate, existingTask.teamId);
            existingEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
          }
        }

        const sharedEmployees = taskEmployees.filter(emp => existingEmployees.some(ee => ee.id === emp.id));
        if (sharedEmployees.length > 0) {
          addToast(
            'error',
            'Conflito de Funcionário',
            `O funcionário ${sharedEmployees[0].name} já está escalado para a tarefa "${getTaskName(existingTask)}" no mesmo horário (${formatHour(existingTask.startHour)} - ${formatHour(existingTask.startHour + existingTask.duration)}).`
          );
          return false; // Prevent saving!
        }
      }
    }

    // A substitution with its whole team is stored without employees, so it
    // follows later changes to the day's schedule, like its recurrence.
    const teamIds = assignedTeamId ? getTeamMembersForDate(checkedDate, assignedTeamId) : [];
    const hasWholeTeam =
      taskEmployees.length === teamIds.length && taskEmployees.every((e) => teamIds.includes(e.id));

    const savedTask: Task = {
      ...taskData,
      id: finalTaskId,
      employees: taskData.isSubstitutionTask && hasWholeTeam ? [] : taskEmployees,
    };

    if (isEditing) {
      setTasks((prev) => {
        if (savedTask.isSubstitutionTask) {
          return prev.map((t) => {
            if (t.id === savedTask.id) {
              return savedTask;
            }
            if (t.id === savedTask.recurrentTaskId) {
              const rTask = t as RecurrentTask;
              const subs = rTask.exceptions?.substitutions || [];
              return {
                ...rTask,
                exceptions: {
                  ...rTask.exceptions,
                  substitutions: subs.map((s) =>
                    s.date === savedTask.originalDate ? { ...s, taskId: savedTask.id } : s
                  ),
                },
              } as RecurrentTask;
            }
            return t;
          });
        }

        // Editing a recurrence saves it under a new id: its substitution tasks move along
        // with it, instead of being left without their recurrence.
        if (isSplitting) {
          prev = prev.map((t) =>
            t.isSubstitutionTask && t.recurrentTaskId === oldTaskId
              ? { ...t, recurrentTaskId: savedTask.id }
              : t
          );
          prev = [...prev, ...frozenTasks.map((t) => ({ ...t, recurrentTaskId: savedTask.id }))];
        }

        const updated = prev.map((t) => (t.id === taskData.id ? savedTask : t));
        return (savedTask as RecurrentTask).isRecurrent
          ? syncSubstitutionTasks(updated, savedTask as unknown as RecurrentTask)
          : updated;
      });
      addToast('success', 'Tarefa Atualizada', `"${getTaskName(savedTask)}" atualizada com sucesso.`);
    } else {
      setTasks((prev) => {
        let finalTasks = prev;

        if (isNewSubstitution && taskData.recurrentTaskId && taskData.originalDate) {
          finalTasks = prev.map((t) => {
            if (t.id === taskData.recurrentTaskId) {
              const rTask = t as RecurrentTask;
              const currentSubs = rTask.exceptions?.substitutions || [];
              const filteredSubs = currentSubs.filter(s => s.date !== taskData.originalDate);
              const newSub = {
                id: 'sub-' + Math.random().toString(36).substr(2, 9),
                taskId: savedTask.id,
                date: taskData.originalDate!,
              };
              return {
                ...rTask,
                exceptions: {
                  ...rTask.exceptions,
                  substitutions: [...filteredSubs, newSub],
                }
              } as RecurrentTask;
            }
            return t;
          });
        }

        const nextTasks = [...finalTasks, savedTask];
        return (savedTask as RecurrentTask).isRecurrent
          ? syncSubstitutionTasks(nextTasks, savedTask as unknown as RecurrentTask)
          : nextTasks;
      });
      if (isNewSubstitution) {
        addToast('success', 'Tarefa Reagendada', `Apenas esta ocorrência de "${getTaskName(savedTask)}" foi atualizada.`);
      } else {
        addToast('success', 'Tarefa Criada', `"${getTaskName(savedTask)}" criada com sucesso.`);
      }
    }

    // After the task is in the store: exclusions are stored inside the recurrent task.
    if (uniqueExceptionDates) {
      setExceptRecurrentTasks((prev) => [
        ...(prev as any[]).filter(exc => exc.recurrentTaskId !== finalTaskId),
        ...uniqueExceptionDates.map(d => ({
          id: 'exc-' + Math.random().toString(36).substr(2, 9),
          recurrentTaskId: finalTaskId,
          date: d
        } as any))
      ]);
    }

    return true;
  };

  const handleDeleteTask = (id: string, onlyThisDate?: string) => {
    const taskToDelete = tasks.find((t) => t.id === id);
    if (!taskToDelete) return;
    // A whole recurrence is ended on the day being viewed.
    const deletedDay = onlyThisDate ?? (taskToDelete.isRecurrent ? selectedDate : taskToDelete.date);
    if (deletedDay && isDateClosed(deletedDay)) {
      addToast('error', 'Mês Fechado', `O dia ${formatFriendlyDate(deletedDay)} está num mês fechado e não pode ser alterado.`);
      return;
    }

    if (taskToDelete.isSubstitutionTask) {
      const parentId = taskToDelete.recurrentTaskId;
      const origDate = taskToDelete.originalDate;
      setTasks((prev) => {
        return prev
          .filter((t) => t.id !== id)
          .map((t) => {
            if (t.id === parentId) {
              const rTask = t as RecurrentTask;
              const subs = rTask.exceptions?.substitutions || [];
              return {
                ...rTask,
                exceptions: {
                  ...rTask.exceptions,
                  substitutions: subs.filter((s) => s.date !== origDate && s.taskId !== id),
                },
              } as RecurrentTask;
            }
            return t;
          });
      });
      addToast('info', 'Substituição Removida', `A substituição foi removida e a ocorrência original foi restaurada.`);
      return;
    }

    if (onlyThisDate) {
      // An exclusion can only cancel a date on which the recurrence occurs.
      if (!(taskToDelete as RecurrentTask).isRecurrent || !isRecurrenceOccurrence(taskToDelete as RecurrentTask, onlyThisDate)) {
        addToast('error', 'Exclusão Inválida', `Não há ocorrência da recorrência no dia ${formatFriendlyDate(onlyThisDate)} para excluir.`);
        return;
      }
      const newException: any = {
        id: 'exc-' + Math.random().toString(36).substr(2, 9),
        recurrentTaskId: id,
        date: onlyThisDate
      };
      setExceptRecurrentTasks((prev) => [...prev, newException]);
      addToast('info', 'Ocorrência Excluída', `A ocorrência de "${getTaskName(taskToDelete)}" em ${formatFriendlyDate(onlyThisDate)} foi excluída da repetição.`);
    } else if ((taskToDelete as RecurrentTask).isRecurrent) {
      // Never removed: ended the day before this one (saved as an update), so the days before it stay.
      useTaskStore.getState().deleteRecurrentTask(id, selectedDate);
      addToast('info', 'Recorrência Encerrada', `"${getTaskName(taskToDelete)}" não ocorre mais a partir de ${formatFriendlyDate(selectedDate)}.`);
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      addToast('info', 'Tarefa Removida', `"${getTaskName(taskToDelete)}" foi excluída permanentemente.`);
    }
  };


  const {
    setIsModalOpen,
    setIsSingleModalOpen,
    choiceModalTask,
    pendingChange,
    handleChoiceCancel,
    setModalEditTask,
  } = useTaskModal();

  /** Drag of a card on the calendar: moves only this day's task (a recurrence gets a substitution for it). */
  const rescheduleOccurrence = ({ task, teamId, hour }: PendingDragDetails): boolean => {
    const assignedTeamId = teamId || null;
    if (!(task as RecurrentTask).isRecurrent) {
      // Employees chosen in another team do not come along.
      const ownEmployees = (task.teamId === assignedTeamId && task.employees) || [];
      let taskEmployees = ownEmployees;
      if (ownEmployees.length === 0 && assignedTeamId) {
        const empIds = getTeamMembersForDate(selectedDate, assignedTeamId);
        taskEmployees = empIds.map((id) => employees.find((e) => e.id === id)).filter(Boolean) as Employee[];
      }

      const startA = hour;
      const endA = hour + task.duration;
      const otherTasksOnDay = tasks.filter(
        (t) => isTaskOnDate(t, selectedDate, exceptRecurrentTasks) && t.id !== task.id
      );

      let conflictFound = false;
      for (const existingTask of otherTasksOnDay) {
        if (existingTask.teamId && existingTask.teamId === assignedTeamId) {
          continue;
        }

        const startB = existingTask.startHour;
        const endB = existingTask.startHour + existingTask.duration;
        const overlapsInTime = startA < endB && startB < endA;

        if (overlapsInTime) {
          let existingEmployees: Employee[] = [];
          if (existingTask.teamId) {
            const isRec = (existingTask as any).isRecurrent;
            if (!isRec && existingTask.employees && existingTask.employees.length > 0) {
              existingEmployees = existingTask.employees;
            } else {
              const empIds = getTeamMembersForDate(selectedDate, existingTask.teamId);
              existingEmployees = empIds
                .map((id) => employees.find((e) => e.id === id))
                .filter(Boolean) as Employee[];
            }
          }

          const sharedEmployees = taskEmployees.filter((emp) =>
            existingEmployees.some((ee) => ee.id === emp.id)
          );
          if (sharedEmployees.length > 0) {
            addToast(
              'error',
              'Conflito de Funcionário',
              `O funcionário ${sharedEmployees[0].name} já está escalado para a tarefa "${getTaskName(existingTask)}" no mesmo horário (${formatHour(existingTask.startHour)} - ${formatHour(existingTask.startHour + existingTask.duration)}).`
            );
            conflictFound = true;
            break;
          }
        }
      }

      if (conflictFound) return false;

      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, teamId: assignedTeamId, startHour: hour, employees: ownEmployees } : t
        )
      );
      addToast('success', 'Tarefa Reagendada', `"${getTaskName(task)}" foi atualizada.`);
    } else {
      const originalDate = selectedDate;
      const subId = 'sub-' + Math.random().toString(36).substr(2, 9);
      const substitutionTaskId = `substitution-${task.id}-${originalDate}-${Math.random().toString(36).substr(2, 5)}`;

      const repEmpIds = assignedTeamId ? getTeamMembersForDate(originalDate, assignedTeamId) : [];
      const repEmps = repEmpIds.map((id) => employees.find((e) => e.id === id)).filter(Boolean) as Employee[];

      const startA = hour;
      const endA = hour + task.duration;
      const otherTasksOnDay = tasks.filter(
        (t) => isTaskOnDate(t, originalDate, exceptRecurrentTasks) && t.id !== task.id
      );

      let conflictFound = false;
      for (const existingTask of otherTasksOnDay) {
        if (existingTask.teamId && existingTask.teamId === assignedTeamId) {
          continue;
        }

        const startB = existingTask.startHour;
        const endB = existingTask.startHour + existingTask.duration;
        const overlapsInTime = startA < endB && startB < endA;

        if (overlapsInTime) {
          let existingEmployees: Employee[] = [];
          if (existingTask.teamId) {
            const isRec = (existingTask as any).isRecurrent;
            if (!isRec && existingTask.employees && existingTask.employees.length > 0) {
              existingEmployees = existingTask.employees;
            } else {
              const empIds = getTeamMembersForDate(originalDate, existingTask.teamId);
              existingEmployees = empIds
                .map((id) => employees.find((e) => e.id === id))
                .filter(Boolean) as Employee[];
            }
          }

          const sharedEmployees = repEmps.filter((emp) =>
            existingEmployees.some((ee) => ee.id === emp.id)
          );
          if (sharedEmployees.length > 0) {
            addToast(
              'error',
              'Conflito de Funcionário',
              `O funcionário ${sharedEmployees[0].name} já está escalado para a tarefa "${getTaskName(existingTask)}" no mesmo horário (${formatHour(existingTask.startHour)} - ${formatHour(existingTask.startHour + existingTask.duration)}).`
            );
            conflictFound = true;
            break;
          }
        }
      }

      if (conflictFound) return false;

      setTasks((prev) => {
        const updated = prev.map((t) => {
          if (t.id === task.id) {
            const rTask = t as RecurrentTask;
            const subs = rTask.exceptions?.substitutions || [];
            return {
              ...rTask,
              exceptions: {
                ...rTask.exceptions,
                substitutions: [...subs, { id: subId, date: originalDate, taskId: substitutionTaskId }],
              },
            } as RecurrentTask;
          }
          return t;
        });

        const replacement: Task = {
          id: substitutionTaskId,
          teamId: assignedTeamId,
          date: originalDate,
          startHour: hour,
          duration: task.duration,
          clientId: task.clientId,
          clientNotes: task.clientNotes,
          isSubstitutionTask: true,
          recurrentTaskId: task.id,
          originalDate,
          isRecurrent: false,
          employees: [], // the whole team of the day
        };

        return [...updated, replacement];
      });

      addToast('success', 'Tarefa Reagendada', `Apenas esta ocorrência de "${getTaskName(task)}" foi atualizada.`);
    }
    return true;
  };

  /** Resize of a card on the calendar: changes only this day's task (a recurrence gets a substitution for it). */
  const resizeOccurrence = ({ task, startHour, duration }: PendingResizeDetails): boolean => {
    if (!(task as RecurrentTask).isRecurrent) {
      let taskEmployees = task.employees || [];
      if ((!task.employees || task.employees.length === 0) && task.teamId) {
        const empIds = getTeamMembersForDate(selectedDate, task.teamId);
        taskEmployees = empIds.map((id) => employees.find((e) => e.id === id)).filter(Boolean) as Employee[];
      }

      const startA = startHour;
      const endA = startHour + duration;
      const otherTasksOnDay = tasks.filter(
        (t) => isTaskOnDate(t, selectedDate, exceptRecurrentTasks) && t.id !== task.id
      );

      let conflictFound = false;
      for (const existingTask of otherTasksOnDay) {
        if (existingTask.teamId && existingTask.teamId === task.teamId) {
          continue;
        }

        const startB = existingTask.startHour;
        const endB = existingTask.startHour + existingTask.duration;
        const overlapsInTime = startA < endB && startB < endA;

        if (overlapsInTime) {
          let existingEmployees: Employee[] = [];
          if (existingTask.teamId) {
            const isRec = (existingTask as any).isRecurrent;
            if (!isRec && existingTask.employees && existingTask.employees.length > 0) {
              existingEmployees = existingTask.employees;
            } else {
              const empIds = getTeamMembersForDate(selectedDate, existingTask.teamId);
              existingEmployees = empIds
                .map((id) => employees.find((e) => e.id === id))
                .filter(Boolean) as Employee[];
            }
          }

          const sharedEmployees = taskEmployees.filter((emp) =>
            existingEmployees.some((ee) => ee.id === emp.id)
          );
          if (sharedEmployees.length > 0) {
            addToast(
              'error',
              'Conflito de Funcionário',
              `O funcionário ${sharedEmployees[0].name} já está escalado para a tarefa "${getTaskName(existingTask)}" no mesmo horário (${formatHour(existingTask.startHour)} - ${formatHour(existingTask.startHour + existingTask.duration)}).`
            );
            conflictFound = true;
            break;
          }
        }
      }

      if (conflictFound) return false;

      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, startHour, duration } : t))
      );
      addToast('success', 'Duração Atualizada', `"${getTaskName(task)}" foi alterada.`);
    } else {
      const originalDate = selectedDate;
      const subId = 'sub-' + Math.random().toString(36).substr(2, 9);
      const substitutionTaskId = `substitution-${task.id}-${originalDate}-${Math.random().toString(36).substr(2, 5)}`;

      const repEmpIds = task.teamId ? getTeamMembersForDate(originalDate, task.teamId) : [];
      const repEmps = repEmpIds.map((id) => employees.find((e) => e.id === id)).filter(Boolean) as Employee[];

      const startA = startHour;
      const endA = startHour + duration;
      const otherTasksOnDay = tasks.filter(
        (t) => isTaskOnDate(t, originalDate, exceptRecurrentTasks) && t.id !== task.id
      );

      let conflictFound = false;
      for (const existingTask of otherTasksOnDay) {
        if (existingTask.teamId && existingTask.teamId === task.teamId) {
          continue;
        }

        const startB = existingTask.startHour;
        const endB = existingTask.startHour + existingTask.duration;
        const overlapsInTime = startA < endB && startB < endA;

        if (overlapsInTime) {
          let existingEmployees: Employee[] = [];
          if (existingTask.teamId) {
            const isRec = (existingTask as any).isRecurrent;
            if (!isRec && existingTask.employees && existingTask.employees.length > 0) {
              existingEmployees = existingTask.employees;
            } else {
              const empIds = getTeamMembersForDate(originalDate, existingTask.teamId);
              existingEmployees = empIds
                .map((id) => employees.find((e) => e.id === id))
                .filter(Boolean) as Employee[];
            }
          }

          const sharedEmployees = repEmps.filter((emp) =>
            existingEmployees.some((ee) => ee.id === emp.id)
          );
          if (sharedEmployees.length > 0) {
            addToast(
              'error',
              'Conflito de Funcionário',
              `O funcionário ${sharedEmployees[0].name} já está escalado para a tarefa "${getTaskName(existingTask)}" no mesmo horário (${formatHour(existingTask.startHour)} - ${formatHour(existingTask.startHour + existingTask.duration)}).`
            );
            conflictFound = true;
            break;
          }
        }
      }

      if (conflictFound) return false;

      setTasks((prev) => {
        const updated = prev.map((t) => {
          if (t.id === task.id) {
            const rTask = t as RecurrentTask;
            const subs = rTask.exceptions?.substitutions || [];
            return {
              ...rTask,
              exceptions: {
                ...rTask.exceptions,
                substitutions: [...subs, { id: subId, date: originalDate, taskId: substitutionTaskId }],
              },
            } as RecurrentTask;
          }
          return t;
        });

        const replacement: Task = {
          id: substitutionTaskId,
          teamId: task.teamId,
          date: originalDate,
          startHour,
          duration,
          clientId: task.clientId,
          clientNotes: task.clientNotes,
          isSubstitutionTask: true,
          recurrentTaskId: task.id,
          originalDate,
          isRecurrent: false,
          employees: [], // the whole team of the day
        };

        return [...updated, replacement];
      });

      addToast('success', 'Duração Atualizada', `Apenas esta ocorrência de "${getTaskName(task)}" foi alterada.`);
    }
    return true;
  };

  /** A move or resize applied to the whole recurrence, from the day being viewed on. */
  const applyChangeToRule = (change: PendingChange) => {
    const { task } = change;
    const ruleId = task.isSubstitutionTask ? task.recurrentTaskId : task.id;
    const rule = tasks.find((t) => t.id === ruleId) as RecurrentTask | undefined;
    if (!rule) return;
    const isDrag = 'hour' in change;
    const saved = handleSaveTask({
      ...rule,
      ...(isDrag
        ? { teamId: change.teamId || null, startHour: Math.min(change.hour, 19 - rule.duration) }
        : { startHour: change.startHour, duration: change.duration }),
      exceptions: {
        exclusions: rule.exceptions?.exclusions ?? [],
        // Copies: saving fills in each rule's taskId.
        substitutions: (rule.exceptions?.substitutions ?? []).map((s) => ({ ...s })),
      },
    } as RecurrentTask);
    // The day's own card, if it has one, keeps its options on a rule edit: it is the card that was changed.
    if (saved && task.isSubstitutionTask) {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== task.id) return t;
          if (!isDrag) return { ...t, startHour: change.startHour, duration: change.duration };
          const teamId = change.teamId || null;
          return { ...t, teamId, startHour: change.hour, employees: t.teamId === teamId ? t.employees : [] } as Task;
        })
      );
    }
  };

  const handleChoiceSelect = (choice: 'single' | 'recurrent') => {
    if (!choiceModalTask) return;

    if (pendingChange) {
      if (choice === 'recurrent') applyChangeToRule(pendingChange);
      else if ('hour' in pendingChange) rescheduleOccurrence(pendingChange);
      else resizeOccurrence(pendingChange);
      handleChoiceCancel();
      return;
    }

    if (choice === 'single') {
      if (!(choiceModalTask as RecurrentTask).isRecurrent) {
        setModalEditTask(choiceModalTask);
        setIsSingleModalOpen(true);
      } else {
        const substitutionTaskId = `substitution-${choiceModalTask.id}-${selectedDate}-${Math.random().toString(36).substr(2, 5)}`;
        setModalEditTask({
          ...choiceModalTask,
          id: substitutionTaskId,
          isRecurrent: false,
          isSubstitutionTask: true,
          recurrentTaskId: choiceModalTask.id,
          originalDate: selectedDate,
          date: selectedDate,
        });
        setIsSingleModalOpen(true);
      }
    } else {
      // From a substitution, "all occurrences" edits its recurrent task.
      const recurrent = choiceModalTask.isSubstitutionTask
        ? tasks.find((t) => t.id === choiceModalTask.recurrentTaskId)
        : choiceModalTask;
      if (recurrent) {
        setModalEditTask(recurrent);
        setIsModalOpen(true);
      }
    }

    handleChoiceCancel();
  };

  return (
    <TaskContext.Provider
      value={{
        tasks,
        setTasks,
        exceptRecurrentTasks,
        setExceptRecurrentTasks,
        handleChoiceSelect,
        rescheduleOccurrence,
        resizeOccurrence,
        handleSaveTask,
        handleDeleteTask,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}

export function useOptionalTask() {
  return useContext(TaskContext);
}

export function useTask() {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTask must be used within a TaskProvider');
  }
  return context;
}
