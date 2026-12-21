import React, { createContext, useContext } from 'react';
import { useApp } from './AppContext';
import { Employee, Task, TaskHistory } from '../types';
import { useHistoricalTaskStore } from '../store/useHistoricalTaskStore';
import { formatHour } from '../utils';
import { pushToast, resolveTaskName, resolveTeamMembersForDate, ToastMessage } from './appHelpers';

export interface HistoricalTaskContextType {
  historicalTasks: TaskHistory[];
  setHistoricalTasks: React.Dispatch<React.SetStateAction<TaskHistory[]>>;
  createHistoricalTask: (taskData: Omit<TaskHistory, 'id'> & { id?: string }) => boolean;
  editHistoricalTask: (taskData: Omit<TaskHistory, 'id'> & { id: string }) => boolean;
  handleSaveHistoricalTask: (taskData: Omit<TaskHistory, 'id'> & { id?: string }) => boolean;
  handleDeleteHistoricalTask: (id: string) => void;
}

const HistoricalTaskContext = createContext<HistoricalTaskContextType | undefined>(undefined);

export function HistoricalTaskProvider({ children }: { children: React.ReactNode }) {
  const {
    teams = [],
    employees = [],
    clients = [],
    teamDayEmployeesHistory = [],
    teamMembersByDate = {},
    TODAY_DATE = '',
    setToasts = () => {},
    setToastLogs = () => {},
  } = useApp();

  const addToast = (type: ToastMessage['type'], title: string, description: string) =>
    pushToast(setToasts, setToastLogs, type, title, description);

  const getTaskName = (t: Partial<Task> | null) => resolveTaskName(t, clients);

  const getTeamMembersForDate = (date: string, teamId: string): string[] =>
    resolveTeamMembersForDate(date, teamId, {
      todayDate: TODAY_DATE,
      teams,
      teamDayEmployeesHistory,
      teamMembersByDate,
    });

  const historicalTasks = useHistoricalTaskStore((state) => state.historicalTasks);
  const setHistoricalTasks: React.Dispatch<React.SetStateAction<TaskHistory[]>> = (action) => {
    useHistoricalTaskStore.getState().setHistoricalTasks(action);
  };

  const validateHistoricalTask = (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ): Employee[] | null => {
    const teamIdToAssign = taskData.teamId;
    const currentHistorical = useHistoricalTaskStore.getState().historicalTasks;
    const otherHistoricalOnDay = currentHistorical.filter(
      (t) => t.date === taskData.date && t.id !== taskData.id
    );

    if (teamIdToAssign) {
      const startA = taskData.startHour;
      const endA = taskData.startHour + taskData.duration;
      const overlap = otherHistoricalOnDay.find((t) => {
        if (t.teamId !== teamIdToAssign) return false;
        const startB = t.startHour;
        const endB = t.startHour + t.duration;
        return startA < endB && startB < endA;
      });

      if (overlap) {
        const teamName = teams.find((t) => t.id === teamIdToAssign)?.name || 'Equipe';
        addToast(
          'warning',
          'Sobreposição Permitida',
          `Atenção: A ${teamName} possui outra tarefa agendada neste horário ("${getTaskName(overlap)}"), mas a tarefa foi salva.`
        );
      }
    }

    const taskEmployees: Employee[] = Array.isArray(taskData.employees)
      ? taskData.employees
      : [];

    const startA = taskData.startHour;
    const endA = taskData.startHour + taskData.duration;

    for (const existingTask of otherHistoricalOnDay) {
      if (existingTask.teamId && existingTask.teamId === teamIdToAssign) {
        continue;
      }

      const startB = existingTask.startHour;
      const endB = existingTask.startHour + existingTask.duration;
      const overlapsInTime = startA < endB && startB < endA;

      if (overlapsInTime) {
        let existingEmployees: Employee[] = [];
        if (existingTask.teamId) {
          if (Array.isArray(existingTask.employees) && existingTask.employees.length > 0) {
            existingEmployees = existingTask.employees;
          } else if (!Array.isArray(existingTask.employees)) {
            const empIds = getTeamMembersForDate(taskData.date, existingTask.teamId);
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
          return null;
        }
      }
    }

    return taskEmployees;
  };

  const createHistoricalTask = (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ): boolean => {
    const taskEmployees = validateHistoricalTask(taskData);
    if (!taskEmployees) return false;

    useHistoricalTaskStore.getState().createHistoricalTask({
      ...taskData,
      employees: taskEmployees,
    });
    addToast('success', 'Histórico Criado', `"${getTaskName(taskData)}" criada no histórico com sucesso.`);
    return true;
  };

  const editHistoricalTask = (
    taskData: Omit<TaskHistory, 'id'> & { id: string }
  ): boolean => {
    const taskEmployees = validateHistoricalTask(taskData);
    if (!taskEmployees) return false;

    const updated = useHistoricalTaskStore.getState().editHistoricalTask(taskData.id, {
      ...taskData,
      employees: taskEmployees,
    });

    if (!updated) return false;

    addToast('success', 'Histórico Atualizado', `"${getTaskName(taskData)}" atualizada com sucesso.`);
    return true;
  };

  const handleSaveHistoricalTask = (
    taskData: Omit<TaskHistory, 'id'> & { id?: string }
  ): boolean => {
    const currentHistorical = useHistoricalTaskStore.getState().historicalTasks;
    const isEditing = !!(taskData.id && currentHistorical.some((t) => t.id === taskData.id));

    if (isEditing && taskData.id) {
      return editHistoricalTask({
        ...taskData,
        id: taskData.id,
      });
    }

    return createHistoricalTask(taskData);
  };

  const handleDeleteHistoricalTask = (id: string) => {
    const currentHistorical = useHistoricalTaskStore.getState().historicalTasks;
    const taskToDelete = currentHistorical.find((t) => t.id === id);
    if (!taskToDelete) return;

    useHistoricalTaskStore.getState().deleteHistoricalTask(id);
    addToast('info', 'Histórico Removido', `"${getTaskName(taskToDelete)}" foi excluída do histórico.`);
  };

  return (
    <HistoricalTaskContext.Provider
      value={{
        historicalTasks,
        setHistoricalTasks,
        createHistoricalTask,
        editHistoricalTask,
        handleSaveHistoricalTask,
        handleDeleteHistoricalTask,
      }}
    >
      {children}
    </HistoricalTaskContext.Provider>
  );
}

export function useOptionalHistoricalTask() {
  return useContext(HistoricalTaskContext);
}

export function useHistoricalTask() {
  const context = useContext(HistoricalTaskContext);
  if (!context) {
    throw new Error('useHistoricalTask must be used within a HistoricalTaskProvider');
  }
  return context;
}
