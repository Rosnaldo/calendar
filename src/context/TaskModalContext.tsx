import React, { createContext, useContext, useState } from 'react';
import { AnyTask, RecurrentTask } from '../types';

export type ChoiceModalAction = 'click' | 'drag' | 'resize';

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
  choiceModalAction: ChoiceModalAction;
  setChoiceModalAction: React.Dispatch<React.SetStateAction<ChoiceModalAction>>;
  pendingDragDetails: PendingDragDetails | null;
  setPendingDragDetails: React.Dispatch<React.SetStateAction<PendingDragDetails | null>>;
  pendingResizeDetails: PendingResizeDetails | null;
  setPendingResizeDetails: React.Dispatch<React.SetStateAction<PendingResizeDetails | null>>;
  modalEditTask: AnyTask | null;
  setModalEditTask: React.Dispatch<React.SetStateAction<AnyTask | null>>;
  modalDefaultTeamId: string | null;
  setModalDefaultTeamId: React.Dispatch<React.SetStateAction<string | null>>;
  modalDefaultHour: number;
  setModalDefaultHour: React.Dispatch<React.SetStateAction<number>>;

  // Modal flow actions
  triggerNewTaskOnRow: (teamId: string, hourSlot: number) => void;
  handleCreateChoiceSelect: (choice: 'single' | 'recurrent') => void;
  triggerEditTask: (task: AnyTask) => void;
  handleChoiceCancel: () => void;
}

const TaskModalContext = createContext<TaskModalContextType | undefined>(undefined);

export function TaskModalProvider({ children }: { children: React.ReactNode }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isCreateChoiceModalOpen, setIsCreateChoiceModalOpen] = useState(false);
  const [isChoiceModalOpen, setIsChoiceModalOpen] = useState(false);
  const [choiceModalTask, setChoiceModalTask] = useState<AnyTask | null>(null);
  const [choiceModalAction, setChoiceModalAction] = useState<ChoiceModalAction>('click');
  const [pendingDragDetails, setPendingDragDetails] = useState<PendingDragDetails | null>(null);
  const [pendingResizeDetails, setPendingResizeDetails] = useState<PendingResizeDetails | null>(null);
  const [modalEditTask, setModalEditTask] = useState<AnyTask | null>(null);
  const [modalDefaultTeamId, setModalDefaultTeamId] = useState<string | null>(null);
  const [modalDefaultHour, setModalDefaultHour] = useState<number>(8.0);

  const triggerNewTaskOnRow = (teamId: string, hourSlot: number) => {
    setModalEditTask(null);
    setModalDefaultTeamId(teamId);
    setModalDefaultHour(hourSlot);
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
    // A substitution opens like its recurrence: edit this occurrence or all of them.
    if (!(task as RecurrentTask).isRecurrent && !task.isSubstitutionTask) {
      setModalEditTask(task);
      setIsSingleModalOpen(true);
      return;
    }
    setChoiceModalTask(task);
    setChoiceModalAction('click');
    setIsChoiceModalOpen(true);
  };

  const handleChoiceCancel = () => {
    setIsChoiceModalOpen(false);
    setChoiceModalTask(null);
    setPendingDragDetails(null);
    setPendingResizeDetails(null);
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
        triggerEditTask,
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
