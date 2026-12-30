import React, { createContext, useContext, useState } from 'react';
import { AnyTask, RecurrentTask, TaskChoiceAction } from '../types';

export interface PendingDragDetails {
  task: AnyTask;
  teamId: string;
  hour: number;
}

export interface PendingResizeDetails {
  task: AnyTask;
  startHour: number;
  duration: number;
}

/** A card moved or resized on the calendar, waiting for the choice between this day and the rule. */
export type PendingChange = PendingDragDetails | PendingResizeDetails;

export interface TaskModalContextType {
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
  choiceModalAction: TaskChoiceAction;
  setChoiceModalAction: React.Dispatch<React.SetStateAction<TaskChoiceAction>>;
  pendingChange: PendingChange | null;
  modalEditTask: AnyTask | null;
  setModalEditTask: React.Dispatch<React.SetStateAction<AnyTask | null>>;
  modalDefaultTeamId: string | null;
  setModalDefaultTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  modalDefaultHour: number;
  setModalDefaultHour: React.Dispatch<React.SetStateAction<number>>;
  modalDefaultDuration: number;
  setModalDefaultDuration: React.Dispatch<React.SetStateAction<number>>;

  // Modal flow actions
  triggerNewTaskOnRow: (teamId: string, hourSlot: number, duration?: number) => void;
  handleCreateChoiceSelect: (choice: 'single' | 'recurrent') => void;
  triggerEditTask: (task: AnyTask) => void;
  /** Asks whether a move or resize of a recurrence's card is for this day only or for the rule. */
  askChangeScope: (change: PendingChange) => void;
  handleChoiceCancel: () => void;
}

const TaskModalContext = createContext<TaskModalContextType | undefined>(undefined);

export function TaskModalProvider({ children }: { children: React.ReactNode }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isCreateChoiceModalOpen, setIsCreateChoiceModalOpen] = useState(false);
  const [isChoiceModalOpen, setIsChoiceModalOpen] = useState(false);
  const [choiceModalTask, setChoiceModalTask] = useState<AnyTask | null>(null);
  const [choiceModalAction, setChoiceModalAction] = useState<TaskChoiceAction>(TaskChoiceAction.Edit);
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);
  const [modalEditTask, setModalEditTask] = useState<AnyTask | null>(null);
  const [modalDefaultTeamId, setModalDefaultTeamId] = useState<string | null>(null);
  const [modalDefaultHour, setModalDefaultHour] = useState<number>(8.0);
  const [modalDefaultDuration, setModalDefaultDuration] = useState<number>(1.0);

  const triggerNewTaskOnRow = (teamId: string, hourSlot: number, duration = 1.0) => {
    setModalEditTask(null);
    setModalDefaultTeamId(teamId);
    setModalDefaultHour(hourSlot);
    setModalDefaultDuration(duration);
    setIsCreateChoiceModalOpen(true);
  };

  const handleCreateChoiceSelect = (choice: 'single' | 'recurrent') => {
    setIsCreateChoiceModalOpen(false);
    if (choice === 'single') {
      setIsSingleModalOpen(true);
    } else {
      setIsModalOpen(true);
    }
  };

  const triggerEditTask = (task: AnyTask) => {
    // A substitution task opens like its recurrence: edit this one or all of them.
    if (!(task as RecurrentTask).isRecurrent && !task.isSubstitutionTask) {
      setModalEditTask(task);
      setIsSingleModalOpen(true);
      return;
    }
    setChoiceModalTask(task);
    setPendingChange(null);
    setChoiceModalAction(TaskChoiceAction.Edit);
    setIsChoiceModalOpen(true);
  };

  const askChangeScope = (change: PendingChange) => {
    const isDrag = 'hour' in change;
    setPendingChange(change);
    // Shown with the new values
    setChoiceModalTask(
      isDrag
        ? { ...change.task, teamId: change.teamId || null, startHour: change.hour }
        : { ...change.task, startHour: change.startHour, duration: change.duration }
    );
    setChoiceModalAction(isDrag ? TaskChoiceAction.Move : TaskChoiceAction.Resize);
    setIsChoiceModalOpen(true);
  };

  const handleChoiceCancel = () => {
    setPendingChange(null);
    setIsChoiceModalOpen(false);
    setChoiceModalTask(null);
  };

  return (
    <TaskModalContext.Provider
      value={{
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
        pendingChange,
        modalEditTask,
        setModalEditTask,
        modalDefaultTeamId,
        setModalDefaultTeamId,
        modalDefaultHour,
        setModalDefaultHour,
        modalDefaultDuration,
        setModalDefaultDuration,
        triggerNewTaskOnRow,
        handleCreateChoiceSelect,
        triggerEditTask,
        askChangeScope,
        handleChoiceCancel,
      }}
    >
      {children}
    </TaskModalContext.Provider>
  );
}

export function useOptionalTaskModal() {
  return useContext(TaskModalContext);
}

export function useTaskModal() {
  const context = useContext(TaskModalContext);
  if (!context) {
    throw new Error('useTaskModal must be used within a TaskModalProvider');
  }
  return context;
}
