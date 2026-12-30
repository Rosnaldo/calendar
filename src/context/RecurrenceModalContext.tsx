import React, { createContext, useContext, useState, useEffect } from 'react';
import { Task, Team, Client, Weekday, ExclusionRule, SubstitutionRule, AnyTask } from '../types';

export interface RecurrentRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    task: Omit<Task, 'id'> & {
      id?: string;
      isRecurrent?: boolean;
      recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
      recurrenceWeekdays?: Weekday[];
      startFrom?: string;
      endAt?: string;
      validUntil?: string;
      exceptions?: {
        substitutions?: SubstitutionRule[];
        exclusions?: ExclusionRule[];
      };
    },
    exceptionDates?: string[]
  ) => boolean; // returns true if success, false if overlap/fail
  onDelete?: (id: string, onlyThisDate?: string) => void;
  task: AnyTask | null; // Null if new task
  teams: Team[];
  clients: Client[];
  defaultDate: string;
  defaultTeamId: string | null;
  defaultHour: number;
  defaultDuration?: number;
  exceptRecurrentTasks: ExclusionRule[];
  readOnly?: boolean;
}

interface RecurrenceModalContextType {
  // Modal props
  isOpen: boolean;
  onClose: () => void;
  onSave: RecurrentRulesModalProps['onSave'];
  onDelete?: (id: string, onlyThisDate?: string) => void;
  task: AnyTask | null;
  teams: Team[];
  clients: Client[];
  defaultDate: string;
  defaultTeamId: string | null;
  defaultHour: number;
  defaultDuration?: number;
  exceptRecurrentTasks: ExclusionRule[];
  readOnly: boolean;

  // Modal UI state
  currentStep: 1 | 2 | 3 | 4;
  setCurrentStep: React.Dispatch<React.SetStateAction<1 | 2 | 3 | 4>>;
  errorMsg: string | null;
  setErrorMsg: React.Dispatch<React.SetStateAction<string | null>>;
  isConfirmingDelete: boolean;
  setIsConfirmingDelete: React.Dispatch<React.SetStateAction<boolean>>;

  isRecurrenceConfigOpen: boolean;
  setIsRecurrenceConfigOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isCalendarOpen: boolean;
  setIsCalendarOpen: React.Dispatch<React.SetStateAction<boolean>>;

  previewYear: number;
  setPreviewYear: React.Dispatch<React.SetStateAction<number>>;
  previewMonth: number;
  setPreviewMonth: React.Dispatch<React.SetStateAction<number>>;

  exclusaoYear: number;
  setExclusaoYear: React.Dispatch<React.SetStateAction<number>>;
  exclusaoMonth: number;
  setExclusaoMonth: React.Dispatch<React.SetStateAction<number>>;

}

const RecurrenceModalContext = createContext<RecurrenceModalContextType | undefined>(undefined);

export function RecurrenceModalProvider({
  children,
  isOpen,
  onClose,
  onSave,
  onDelete,
  task,
  teams,
  clients,
  defaultDate,
  defaultTeamId,
  defaultHour,
  defaultDuration = 1.0,
  exceptRecurrentTasks,
  readOnly = false,
}: RecurrentRulesModalProps & { children: React.ReactNode }) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Collapse states
  const [isRecurrenceConfigOpen, setIsRecurrenceConfigOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // Static preview calendar states
  const [previewYear, setPreviewYear] = useState(2026);
  const [previewMonth, setPreviewMonth] = useState(4); // 0-indexed month

  // Interactive exclusion calendar states
  const [exclusaoYear, setExclusaoYear] = useState(2026);
  const [exclusaoMonth, setExclusaoMonth] = useState(4); // 0-indexed month

  // Reset modal UI state when modal opens or standard values change
  useEffect(() => {
    setCurrentStep(1);

    // Set preview calendar date based on current defaultDate or task date
    // An edit opens on the day it applies from
    const baseDate = defaultDate || task?.date || '';
    if (baseDate) {
      const parts = baseDate.split('-').map(Number);
      if (parts.length === 3) {
        setPreviewYear(parts[0]);
        setPreviewMonth(parts[1] - 1);
      }
    }

    setErrorMsg(null);
    setIsConfirmingDelete(false);
    setIsRecurrenceConfigOpen(false);
  }, [task, isOpen, defaultDate, defaultTeamId, defaultHour, exceptRecurrentTasks]);

  return (
    <RecurrenceModalContext.Provider
      value={{
        isOpen,
        onClose,
        onSave,
        onDelete,
        task,
        teams,
        clients,
        defaultDate,
        defaultTeamId,
        defaultHour,
        defaultDuration,
        exceptRecurrentTasks,
        readOnly,

        currentStep,
        setCurrentStep,
        errorMsg,
        setErrorMsg,
        isConfirmingDelete,
        setIsConfirmingDelete,

        isRecurrenceConfigOpen,
        setIsRecurrenceConfigOpen,
        isCalendarOpen,
        setIsCalendarOpen,

        previewYear,
        setPreviewYear,
        previewMonth,
        setPreviewMonth,

        exclusaoYear,
        setExclusaoYear,
        exclusaoMonth,
        setExclusaoMonth,

      }}
    >
      {children}
    </RecurrenceModalContext.Provider>
  );
}

export function useRecurrenceModal() {
  const context = useContext(RecurrenceModalContext);
  if (!context) {
    throw new Error('useRecurrenceModal must be used within a RecurrenceModalProvider');
  }
  return context;
}
