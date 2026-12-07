import React, { createContext, useContext, useState } from 'react';
import { TaskHistory } from '../types';

export interface HistoricalTaskModalContextType {
  isHistoricalModalOpen: boolean;
  setIsHistoricalModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  historicalEditTask: TaskHistory | null;
  setHistoricalEditTask: React.Dispatch<React.SetStateAction<TaskHistory | null>>;
  openHistoricalEditModal: (task: TaskHistory) => void;
  closeHistoricalEditModal: () => void;
}

const HistoricalTaskModalContext = createContext<HistoricalTaskModalContextType | undefined>(undefined);

export function HistoricalTaskModalProvider({ children }: { children: React.ReactNode }) {
  const [isHistoricalModalOpen, setIsHistoricalModalOpen] = useState(false);
  const [historicalEditTask, setHistoricalEditTask] = useState<TaskHistory | null>(null);

  const openHistoricalEditModal = (task: TaskHistory) => {
    setHistoricalEditTask(task);
    setIsHistoricalModalOpen(true);
  };

  const closeHistoricalEditModal = () => {
    setIsHistoricalModalOpen(false);
    setHistoricalEditTask(null);
  };

  return (
    <HistoricalTaskModalContext.Provider
      value={{
        isHistoricalModalOpen,
        setIsHistoricalModalOpen,
        historicalEditTask,
        setHistoricalEditTask,
        openHistoricalEditModal,
        closeHistoricalEditModal,
      }}
    >
      {children}
    </HistoricalTaskModalContext.Provider>
  );
}

export function useOptionalHistoricalTaskModal() {
  return useContext(HistoricalTaskModalContext);
}

export function useHistoricalTaskModal() {
  const context = useContext(HistoricalTaskModalContext);
  if (!context) {
    throw new Error('useHistoricalTaskModal must be used within a HistoricalTaskModalProvider');
  }
  return context;
}
