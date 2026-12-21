import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useApp } from './AppContext';
import { HistoricalTaskProvider, useOptionalHistoricalTask } from './HistoricalTaskContext';
import { TeamProvider, useOptionalTeam, useTeam } from './TeamContext';
import { TaskProvider, useOptionalTask, useTask } from './TaskContext';
import { TaskModalProvider, useOptionalTaskModal, useTaskModal } from './TaskModalContext';
import { HistoricalTaskModalProvider, useOptionalHistoricalTaskModal } from './HistoricalTaskModalContext';
import { Task, TaskHistory, Team, Client, Employee, RecurrentTask, ExclusionRule, AnyTask } from '../types';
import { isTaskOnDate, checkOverlaps, getTaskEmployees, formatHour, INITIAL_TEAMS } from '../utils';

interface CalendarContextType {
  // Calendar states
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  draggingTask: AnyTask | null;
  setDraggingTask: React.Dispatch<React.SetStateAction<AnyTask | null>>;
  dragOverTeamId: string | null;
  setDragOverTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  dragOverHour: number | null;
  setDragOverHour: React.Dispatch<React.SetStateAction<number | null>>;

  resizingTaskId: string | null;
  setResizingTaskId: React.Dispatch<React.SetStateAction<string | null>>;
  resizeSessionRef: React.MutableRefObject<{
    id: string;
    direction: 'top' | 'bottom';
    initialStartHour: number;
    initialDuration: number;
    startY: number;
  } | null>;
  justResizedTaskIdRef: React.MutableRefObject<string | null>;
  timelineGridRef: React.RefObject<HTMLDivElement>;

  // Modals
  isModalOpen: boolean;
  setIsModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSingleModalOpen: boolean;
  setIsSingleModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCreateChoiceModalOpen: boolean;
  setIsCreateChoiceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isChoiceModalOpen: boolean;
  setIsChoiceModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  choiceModalTask: AnyTask | null;
  setChoiceModalTask: React.Dispatch<React.SetStateAction<AnyTask | null>>;
  choiceModalAction: 'click' | 'drag' | 'resize';
  setChoiceModalAction: React.Dispatch<React.SetStateAction<'click' | 'drag' | 'resize'>>;
  pendingDragDetails: {
    task: AnyTask;
    teamId: string;
    hour: number;
  } | null;
  setPendingDragDetails: React.Dispatch<React.SetStateAction<{
    task: AnyTask;
    teamId: string;
    hour: number;
  } | null>>;
  pendingResizeDetails: {
    task: AnyTask;
    startHour: number;
    duration: number;
  } | null;
  setPendingResizeDetails: React.Dispatch<React.SetStateAction<{
    task: AnyTask;
    startHour: number;
    duration: number;
  } | null>>;
  modalEditTask: AnyTask | null;
  setModalEditTask: React.Dispatch<React.SetStateAction<AnyTask | null>>;
  modalDefaultTeamId: string | null;
  setModalDefaultTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  modalDefaultHour: number;
  setModalDefaultHour: React.Dispatch<React.SetStateAction<number>>;

  // Actions
  navigateDay: (direction: 'prev' | 'next') => void;
  setToday: () => void;
  handleDragStart: (e: React.DragEvent, task: AnyTask) => void;
  handleDragEnd: () => void;
  handleDragOverRow: (e: React.DragEvent, teamId: string) => void;
  handleDropRow: (e: React.SyntheticEvent, teamId: string) => void;
  handleDropUnassign: (e: React.DragEvent) => void;
  triggerNewTaskOnRow: (teamId: string, hourSlot: number) => void;
  triggerEditTask: (task: AnyTask) => void;
  handleResizeStart: (e: React.PointerEvent, task: AnyTask, direction: 'top' | 'bottom') => void;
  handleCreateChoiceSelect: (choice: 'single' | 'recurrent') => void;
  handleChoiceSelect: (choice: 'single' | 'recurrent') => void;
  handleChoiceCancel: () => void;
  handleClearDay: () => void;

  // Forwarded & Derived States
  tasks: AnyTask[];
  teams: Team[];
  clients: Client[];
  exceptRecurrentTasks: ExclusionRule[];
  concludedDays: string[];
  isDayConcluded: boolean;
  isPastDay: boolean;
  filteredTasksForDay: AnyTask[];
  TODAY_DATE: string;
  getTaskName: (t: Partial<Task> | null) => string;
  handleSaveTask: (
    taskData: Omit<Task, 'id' | 'employees'> & { id?: string; employees?: Employee[] },
    exceptionDates?: string[]
  ) => boolean;
  handleDeleteTask: (id: string, onlyThisDate?: string) => void;
}

const CalendarContext = createContext<CalendarContextType | undefined>(undefined);

export function CalendarProvider({ children }: { children: React.ReactNode }) {
  const existingTaskContext = useOptionalTask();
  const existingTeamContext = useOptionalTeam();
  const existingHistoricalContext = useOptionalHistoricalTask();
  const existingTaskModalContext = useOptionalTaskModal();
  const existingHistoricalModalContext = useOptionalHistoricalTaskModal();

  let content = <CalendarProviderInner>{children}</CalendarProviderInner>;
  if (!existingHistoricalModalContext) {
    content = <HistoricalTaskModalProvider>{content}</HistoricalTaskModalProvider>;
  }
  if (!existingHistoricalContext) {
    content = <HistoricalTaskProvider>{content}</HistoricalTaskProvider>;
  }
  if (!existingTeamContext) {
    content = <TeamProvider>{content}</TeamProvider>;
  }
  if (!existingTaskContext) {
    content = <TaskProvider>{content}</TaskProvider>;
  }
  // TaskProvider depends on TaskModalContext, so the modal provider must wrap it.
  if (!existingTaskModalContext) {
    content = <TaskModalProvider>{content}</TaskModalProvider>;
  }
  return content;
}

function CalendarProviderInner({ children }: { children: React.ReactNode }) {
  const {
    tasks,
    setTasks,
    clients,
    employees,
    getTeamMembersForDate,
    exceptRecurrentTasks,
    historicalTasks = [],
    concludedDays = [],
    addToast,
    getTaskName,
    TODAY_DATE,
    selectedDate,
    setSelectedDate,
  } = useApp();
  const { handleSaveTask, handleDeleteTask, handleChoiceSelect } = useTask();

  const { teams } = useTeam();
  const historicalContext = useOptionalHistoricalTask();
  const historicalModalContext = useOptionalHistoricalTaskModal();
  const effectiveHistoricalTasks = historicalContext?.historicalTasks ?? historicalTasks;

  const {
    isModalOpen,
    setIsModalOpen,
    isSingleModalOpen,
    setIsSingleModalOpen,
    isCreateChoiceModalOpen,
    setIsCreateChoiceModalOpen,
    isChoiceModalOpen,
    setIsChoiceModalOpen,
    choiceModalTask,
    setChoiceModalTask,
    choiceModalAction,
    setChoiceModalAction,
    pendingDragDetails,
    setPendingDragDetails,
    pendingResizeDetails,
    setPendingResizeDetails,
    modalEditTask,
    setModalEditTask,
    modalDefaultTeamId,
    setModalDefaultTeamId,
    modalDefaultHour,
    setModalDefaultHour,
    triggerNewTaskOnRow,
    handleCreateChoiceSelect,
    triggerEditTask: triggerNonHistoricalEditTask,
    handleChoiceCancel,
  } = useTaskModal();

  const [draggingTask, setDraggingTask] = useState<Task | null>(null);
  const [dragOverTeamId, setDragOverTeamId] = useState<string | null>(null);
  const [dragOverHour, setDragOverHour] = useState<number | null>(null);

  const [resizingTaskId, setResizingTaskId] = useState<string | null>(null);
  const resizeSessionRef = useRef<{
    id: string;
    direction: 'top' | 'bottom';
    initialStartHour: number;
    initialDuration: number;
    startY: number;
  } | null>(null);
  const justResizedTaskIdRef = useRef<string | null>(null);
  const timelineGridRef = useRef<HTMLDivElement>(null);
  const latestResizeDetailsRef = useRef<{ startHour: number; duration: number } | null>(null);

  // Computed Values
  const isDayConcluded = concludedDays.includes(selectedDate);
  const isPastDay = selectedDate < TODAY_DATE;

  // Keep references updated for pointermove/up listeners
  const tasksRef = useRef<AnyTask[]>(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const exceptRecurrentTasksRef = useRef<ExclusionRule[]>(exceptRecurrentTasks);
  useEffect(() => {
    exceptRecurrentTasksRef.current = exceptRecurrentTasks;
  }, [exceptRecurrentTasks]);

  const filteredTasksForDay = React.useMemo(() => {
    let dayTasks: AnyTask[] = [];
    if (isDayConcluded || isPastDay) {
      dayTasks = effectiveHistoricalTasks.filter((t) => t.date === selectedDate);
    } else {
      dayTasks = tasks.filter((t) => isTaskOnDate(t, selectedDate, exceptRecurrentTasks));
    }
    return dayTasks.map(t => {
      if (!t.teamId) return { ...t, employees: [] };
      if (isDayConcluded || isPastDay) {
        if (Array.isArray(getTaskEmployees(t))) {
          return t as Task;
        }
      } else {
        const isRec = (t as any).isRecurrent;
        const taskEmployees = getTaskEmployees(t);
        if (!isRec && taskEmployees && taskEmployees.length > 0) {
          return t as Task;
        }
      }
      const empIds = getTeamMembersForDate(selectedDate, t.teamId);
      const emps = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      return {
        ...t,
        employees: emps
      };
    });
  }, [tasks, effectiveHistoricalTasks, selectedDate, isPastDay, isDayConcluded, exceptRecurrentTasks, employees, getTeamMembersForDate]);

  const setToday = () => {
    setSelectedDate(TODAY_DATE);
  };

  const navigateDay = (direction: 'prev' | 'next') => {
    const d = new Date(selectedDate + 'T12:00:00');
    if (direction === 'prev') {
      d.setDate(d.getDate() - 1);
    } else {
      d.setDate(d.getDate() + 1);
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const handleClearDay = () => {
    const updated = tasks.map(t => t.date === selectedDate ? { ...t, teamId: null } : t);
    setTasks(updated);
    addToast('info', 'Programação Limpa', 'Todas as atribuições do dia selecionado foram desvinculadas das equipes.');
  };

  // Drag start/end events
  const handleDragStart = (e: React.DragEvent, task: Task) => {
    setDraggingTask(task);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.setData('text', task.id);
      } catch (err) {
        // Fallback for IE/legacy engines if needed
      }
    }
  };

  const handleDragEnd = () => {
    setDraggingTask(null);
    setDragOverTeamId(null);
    setDragOverHour(null);
  };

  const handleDragOverRow = (e: React.DragEvent, teamId: string) => {
    e.preventDefault();
    if (!draggingTask) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const progress = Math.max(0, Math.min(1, x / rect.width));
    const totalSpan = 13.0;
    const hourCalculated = 6.0 + progress * totalSpan;
    
    let hourSnapped = Math.round(hourCalculated * 2) / 2;
    const maxStart = 19.0 - draggingTask.duration;
    if (hourSnapped > maxStart) hourSnapped = maxStart;
    if (hourSnapped < 6.0) hourSnapped = 6.0;

    setDragOverTeamId(teamId);
    setDragOverHour(hourSnapped);
  };

  const handleDropRow = (e: React.SyntheticEvent, teamId: string) => {
    e.preventDefault();
    if (!draggingTask || dragOverHour === null) return;

    const destinationHour = dragOverHour;
    const destinationTeam = teamId;

    if (!(draggingTask as RecurrentTask).isRecurrent) {
      // Employees chosen in another team do not come along: the task gets the new team's.
      const changesTeam = draggingTask.teamId !== destinationTeam;
      const updatedTask = {
        ...draggingTask,
        teamId: destinationTeam,
        startHour: destinationHour,
        employees: changesTeam ? [] : draggingTask.employees,
      };
      let taskEmployees = updatedTask.employees || [];
      if ((!updatedTask.employees || updatedTask.employees.length === 0) && destinationTeam) {
        const empIds = getTeamMembersForDate(selectedDate, destinationTeam);
        taskEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      }

      // Check for employee conflicts
      const startA = destinationHour;
      const endA = destinationHour + updatedTask.duration;
      const otherTasksOnDay = tasks.filter(t => 
        isTaskOnDate(t, selectedDate, exceptRecurrentTasks) && 
        t.id !== draggingTask.id
      );

      let conflictFound = false;
      for (const existingTask of otherTasksOnDay) {
        // Bypass employee conflict if overlapping tasks are assigned to the SAME team
        if (existingTask.teamId && existingTask.teamId === destinationTeam) {
          continue;
        }

        const startB = existingTask.startHour;
        const endB = existingTask.startHour + existingTask.duration;
        const overlapsInTime = startA < endB && startB < endA;

        if (overlapsInTime) {
          let existingEmployees: Employee[] = [];
          if (existingTask.teamId) {
            const isRec = (existingTask as any).isRecurrent;
            const ownEmployees = getTaskEmployees(existingTask);
            if (!isRec && ownEmployees && ownEmployees.length > 0) {
              existingEmployees = ownEmployees;
            } else {
              const empIds = getTeamMembersForDate(selectedDate, existingTask.teamId);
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
            conflictFound = true;
            break;
          }
        }
      }

      if (conflictFound) {
        handleDragEnd();
        return;
      }

      setTasks((prev) =>
        prev.map((t) =>
          t.id === draggingTask.id
            ? { ...t, teamId: destinationTeam, startHour: destinationHour, ...(changesTeam ? { employees: [] } : {}) }
            : t
        )
      );
      addToast('success', 'Tarefa Reagendada', `"${getTaskName(draggingTask)}" foi atualizada.`);
      handleDragEnd();
      return;
    }

    setPendingDragDetails({
      task: draggingTask,
      teamId: destinationTeam,
      hour: destinationHour,
    });
    setChoiceModalTask(draggingTask);
    setChoiceModalAction('drag');
    setIsChoiceModalOpen(true);
    handleDragEnd();
  };

  const handleDropUnassign = (e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingTask) return;
    
    if (!(draggingTask as RecurrentTask).isRecurrent) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === draggingTask.id
            ? { ...t, teamId: '', startHour: 8.0 }
            : t
        )
      );
      addToast('success', 'Tarefa Reagendada', `"${getTaskName(draggingTask)}" foi atualizada.`);
      handleDragEnd();
      return;
    }

    setPendingDragDetails({
      task: draggingTask,
      teamId: '',
      hour: 8.0,
    });
    setChoiceModalTask(draggingTask);
    setChoiceModalAction('drag');
    setIsChoiceModalOpen(true);
    handleDragEnd();
  };

  const triggerEditTask = (task: Task) => {
    const isHistorical =
      isDayConcluded ||
      isPastDay ||
      effectiveHistoricalTasks.some((ht) => ht.id === task.id);

    if (isHistorical) {
      historicalModalContext?.openHistoricalEditModal(task as TaskHistory);
      return;
    }

    triggerNonHistoricalEditTask(task);
  };

  const handleResizeStart = (e: React.PointerEvent, task: Task, direction: 'top' | 'bottom') => {
    e.stopPropagation();
    e.preventDefault();
    justResizedTaskIdRef.current = null;
    setResizingTaskId(task.id);
    resizeSessionRef.current = {
      id: task.id,
      direction,
      initialStartHour: task.startHour,
      initialDuration: task.duration,
      startY: e.clientY
    };
    latestResizeDetailsRef.current = {
      startHour: task.startHour,
      duration: task.duration,
    };
  };

  // Resize pointer events effect
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = resizeSessionRef.current;
      if (!session) return;

      const deltaY = e.clientY - session.startY;
      const stepValue = 24;
      const stepsMoved = Math.round(deltaY / stepValue);
      const hourChange = stepsMoved * 0.5;

      if (session.direction === 'bottom') {
        let newDuration = session.initialDuration + hourChange;
        newDuration = Math.round(newDuration * 2) / 2;
        newDuration = Math.max(0.5, newDuration);

        const currentTasks = tasksRef.current;
        const target = currentTasks.find(t => t.id === session.id);
        const startHour = target ? target.startHour : session.initialStartHour;
        if (startHour + newDuration > 19.0) {
          newDuration = 19.0 - startHour;
        }

        latestResizeDetailsRef.current = {
          startHour,
          duration: newDuration,
        };

        setTasks((prev) => {
          const target = prev.find(t => t.id === session.id);
          if (!target) return prev;
          if (target.startHour + newDuration > 19.0) {
            newDuration = 19.0 - target.startHour;
          }
          return prev.map(t => t.id === session.id ? { ...t, duration: newDuration } : t);
        });
      } else {
        let newStartHour = session.initialStartHour + hourChange;
        newStartHour = Math.round(newStartHour * 2) / 2;
        let newDuration = session.initialDuration - hourChange;
        newDuration = Math.round(newDuration * 2) / 2;

        if (newStartHour < 6.0) {
          const diff = 6.0 - session.initialStartHour;
          newStartHour = 6.0;
          newDuration = session.initialDuration - diff;
        }

        if (newDuration < 0.5) {
          newDuration = 0.5;
          newStartHour = session.initialStartHour + session.initialDuration - 0.5;
        }

        if (newStartHour > 18.5) {
          newStartHour = 18.5;
          newDuration = 0.5;
        }

        latestResizeDetailsRef.current = {
          startHour: newStartHour,
          duration: newDuration,
        };

        setTasks((prev) => {
          const target = prev.find(t => t.id === session.id);
          if (!target) return prev;
          return prev.map(t => t.id === session.id ? { ...t, startHour: newStartHour, duration: newDuration } : t);
        });
      }
    };

    const handlePointerUp = () => {
      const session = resizeSessionRef.current;
      if (!session) return;

      const latestResize = latestResizeDetailsRef.current;
      const resizedStartHour = latestResize ? latestResize.startHour : session.initialStartHour;
      const resizedDuration = latestResize ? latestResize.duration : session.initialDuration;

      const currentTasks = tasksRef.current;
      const originalTask = currentTasks.find(t => t.id === session.id);
      if (!originalTask) {
        setResizingTaskId(null);
        resizeSessionRef.current = null;
        latestResizeDetailsRef.current = null;
        return;
      }

      const finalTask = {
        ...originalTask,
        startHour: resizedStartHour,
        duration: resizedDuration,
      };

      const otherTasks = currentTasks.filter(t => t.id !== session.id);
      const overlap = finalTask.teamId
        ? checkOverlaps(
            otherTasks,
            finalTask.teamId,
            finalTask.date,
            resizedStartHour,
            resizedDuration,
            finalTask.id,
            exceptRecurrentTasksRef.current
          )
        : null;

      if (overlap) {
        const teamName = teams.find(t => t.id === finalTask.teamId)?.name || 'Equipe';
        addToast(
          'warning',
          'Sobreposição Permitida',
          `Atenção: A ${teamName} possui outra tarefa agendada neste horário ("${getTaskName(overlap)}"), mas a alteração foi salva.`
        );
      }

      if (!(finalTask as RecurrentTask).isRecurrent) {
        // Let's validate employee conflicts
        const finalEmployees = getTaskEmployees(finalTask);
        let taskEmployees = finalEmployees || [];
        if ((!finalEmployees || finalEmployees.length === 0) && finalTask.teamId) {
          const empIds = getTeamMembersForDate(finalTask.date, finalTask.teamId);
          taskEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
        }

        const startA = resizedStartHour;
        const endA = resizedStartHour + resizedDuration;
        const otherTasksOnDay = currentTasks.filter(t => 
          isTaskOnDate(t, finalTask.date, exceptRecurrentTasksRef.current) && 
          t.id !== finalTask.id
        );

        let conflictFound = false;
        for (const existingTask of otherTasksOnDay) {
          // Bypass employee conflict if overlapping tasks are assigned to the SAME team
          if (existingTask.teamId && existingTask.teamId === finalTask.teamId) {
            continue;
          }

          const startB = existingTask.startHour;
          const endB = existingTask.startHour + existingTask.duration;
          const overlapsInTime = startA < endB && startB < endA;

          if (overlapsInTime) {
            let existingEmployees: Employee[] = [];
            if (existingTask.teamId) {
              const isRec = (existingTask as any).isRecurrent;
              const ownEmployees = getTaskEmployees(existingTask);
              if (!isRec && ownEmployees && ownEmployees.length > 0) {
                existingEmployees = ownEmployees;
              } else {
                const empIds = getTeamMembersForDate(finalTask.date, existingTask.teamId);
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
              conflictFound = true;
              break;
            }
          }
        }

        if (conflictFound) {
          // Revert the local optimistic state by setting it back to the original values
          setTasks((prev) =>
            prev.map(t =>
              t.id === session.id
                ? { ...t, startHour: session.initialStartHour, duration: session.initialDuration }
                : t
            )
          );
          setResizingTaskId(null);
          resizeSessionRef.current = null;
          latestResizeDetailsRef.current = null;
          return;
        }

        setTasks((prev) =>
          prev.map(t =>
            t.id === session.id
              ? { ...t, startHour: resizedStartHour, duration: resizedDuration }
              : t
          )
        );
        if (!overlap) {
          addToast('success', 'Duração Atualizada', `"${getTaskName(finalTask)}" foi alterada.`);
        }
      } else {
        setTasks((prev) =>
          prev.map(t =>
            t.id === session.id
              ? { ...t, startHour: session.initialStartHour, duration: session.initialDuration }
              : t
          )
        );

        setPendingResizeDetails({
          task: originalTask,
          startHour: resizedStartHour,
          duration: resizedDuration,
        });
        setChoiceModalTask(finalTask);
        setChoiceModalAction('resize');
        setIsChoiceModalOpen(true);
      }

      justResizedTaskIdRef.current = session.id;
      setTimeout(() => {
        justResizedTaskIdRef.current = null;
      }, 150);

      setResizingTaskId(null);
      resizeSessionRef.current = null;
      latestResizeDetailsRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [teams, setTasks, exceptRecurrentTasksRef, addToast, getTaskName]);

  return (
    <CalendarContext.Provider
      value={{
        selectedDate,
        setSelectedDate,
        draggingTask,
        setDraggingTask,
        dragOverTeamId,
        setDragOverTeamId,
        dragOverHour,
        setDragOverHour,
        resizingTaskId,
        setResizingTaskId,
        resizeSessionRef,
        justResizedTaskIdRef,
        timelineGridRef,

        isModalOpen,
        setIsModalOpen,
        isSingleModalOpen,
        setIsSingleModalOpen,
        isCreateChoiceModalOpen,
        setIsCreateChoiceModalOpen,
        isChoiceModalOpen,
        setIsChoiceModalOpen,
        choiceModalTask,
        setChoiceModalTask,
        choiceModalAction,
        setChoiceModalAction,
        pendingDragDetails,
        setPendingDragDetails,
        pendingResizeDetails,
        setPendingResizeDetails,
        modalEditTask,
        setModalEditTask,
        modalDefaultTeamId,
        setModalDefaultTeamId,
        modalDefaultHour,
        setModalDefaultHour,

        navigateDay,
        setToday,
        handleDragStart,
        handleDragEnd,
        handleDragOverRow,
        handleDropRow,
        handleDropUnassign,
        triggerNewTaskOnRow,
        triggerEditTask,
        handleResizeStart,
        handleCreateChoiceSelect,
        handleChoiceSelect,
        handleChoiceCancel,
        handleClearDay,

        tasks,
        teams: (!teams || teams.length === 0) ? INITIAL_TEAMS : teams,
        clients,
        exceptRecurrentTasks,
        concludedDays,
        isDayConcluded,
        isPastDay,
        filteredTasksForDay,
        TODAY_DATE,
        getTaskName,
        handleSaveTask,
        handleDeleteTask,
      }}
    >
      {children}
    </CalendarContext.Provider>
  );
}

export function useCalendar() {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error('useCalendar must be used within a CalendarProvider');
  }
  return context;
}
