import React, { createContext, useContext, useState, useEffect } from 'react';
import JSZip from 'jszip';
import { RecurrentTask, Weekday, SubstitutionRule } from '../types';
import { additionalDays, getTimeSlots, formatFriendlyDate, isRecurrenceOccurrence, recurrenceStart } from '../utils';
import { useApp } from './AppContext';
import { useRecurrenceModal } from './RecurrenceModalContext';

const WEEKDAY_ORDER = [
  Weekday.Sunday,
  Weekday.Monday,
  Weekday.Tuesday,
  Weekday.Wednesday,
  Weekday.Thursday,
  Weekday.Friday,
  Weekday.Saturday
];

const weekdayOf = (date: string) => WEEKDAY_ORDER[new Date(`${date}T12:00:00Z`).getUTCDay()];

/** How a day shows on the recurrence's calendars. */
export type RecurrenceDayStatus = 'scheduled' | 'cancelled' | 'additional';

interface RecurrenceContextType {
  // Task form state
  clientNotes: string;
  setClientNotes: React.Dispatch<React.SetStateAction<string>>;
  teamId: string;
  setTeamId: React.Dispatch<React.SetStateAction<string>>;
  clientId: string;
  setClientId: React.Dispatch<React.SetStateAction<string>>;
  date: string;
  startHour: number;
  setStartHour: React.Dispatch<React.SetStateAction<number>>;
  duration: number;
  setDuration: React.Dispatch<React.SetStateAction<number>>;

  // Recurrence state
  isRecurrent: boolean;
  setIsRecurrent: React.Dispatch<React.SetStateAction<boolean>>;
  recurrenceType: 'semanal' | 'quinzenal' | 'mensal';
  setRecurrenceType: React.Dispatch<React.SetStateAction<'semanal' | 'quinzenal' | 'mensal'>>;
  recurrenceWeekdays: Weekday[];
  setRecurrenceWeekdays: React.Dispatch<React.SetStateAction<Weekday[]>>;
  /** First day the recurrence applies: see RecurrentTask.startFrom. */
  startFrom: string;
  endAt: string;
  /** The days the recurrence applies, from `start` to `end` ('' for no end). */
  setRange: (start: string, end: string) => void;
  /** Not in a closed month; an edit applies from the day being viewed on, so it can't start before it. */
  isStartAllowed: (date: string) => boolean;
  /**
   * Occurrences before the day an edit applies from: they stay as they are, whatever the
   * schedule in the form, unless cancelled.
   */
  isKeptOccurrence: (date: string) => boolean;
  /** Days with something to show, for the schedule and exceptions in the form; null for the others. */
  dayStatus: (date: string) => RecurrenceDayStatus | null;
  showExceptionsStep: boolean;

  localExceptions: string[];
  setLocalExceptions: React.Dispatch<React.SetStateAction<string[]>>;
  newExceptionDate: string;
  setNewExceptionDate: React.Dispatch<React.SetStateAction<string>>;

  /**
   * The recurrence's substitutions: made from "edit this occurrence" on the calendar, or here by
   * clicking a day outside the occurrences (an additional day).
   */
  localSubstitutions: SubstitutionRule[];

  // Actions & derived values
  isExporting: boolean;
  handleDownloadZip: () => Promise<void>;
  addDateToExceptions: (dateToAdd: string) => void;
  toggleDateInExceptions: (dateToToggle: string) => void;
  /** Substitution dates outside the occurrences of the form's schedule: additional days. */
  additionalDays: string[];
  /** Exceções calendar click: an occurrence toggles its exclusion, another day its substitution. */
  toggleExceptionDay: (dateStr: string) => void;
  getShortFriendly: (dStr: string) => string;
  handleSubmit: (e?: React.FormEvent) => void;
  handleNextStep: () => void;
  getTodayString: () => string;
  hourSlots: number[];
  durationOptions: { label: string; value: number }[];
  WEEKDAY_ORDER: Weekday[];
}

const RecurrenceContext = createContext<RecurrenceContextType | undefined>(undefined);

export function RecurrenceProvider({ children }: { children: React.ReactNode }) {
  const {
    isOpen,
    onClose,
    onSave,
    task,
    teams,
    clients,
    defaultDate,
    defaultTeamId,
    defaultHour,
    defaultDuration = 1.0,
    exceptRecurrentTasks,
    currentStep,
    setCurrentStep,
    setErrorMsg,
    setPreviewYear,
    setPreviewMonth,
    setExclusaoYear,
    setExclusaoMonth,
  } = useRecurrenceModal();

  const [clientNotes, setClientNotes] = useState('');
  const [teamId, setTeamId] = useState<string | 'unassigned'>('unassigned');
  const [clientId, setClientId] = useState<string | 'none'>('none');
  const [date, setDate] = useState('');
  const [startHour, setStartHour] = useState(8.0);
  const [duration, setDuration] = useState(1.0);

  // Recurrence states
  const [isRecurrent, setIsRecurrent] = useState(true);
  const [recurrenceType, setRecurrenceType] = useState<'semanal' | 'quinzenal' | 'mensal'>('semanal');
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<Weekday[]>([]);
  const [endAt, setEndAt] = useState('');
  const showExceptionsStep = isRecurrent;

  // Exceptions states
  const [localExceptions, setLocalExceptions] = useState<string[]>([]);
  const [newExceptionDate, setNewExceptionDate] = useState('');

  // Date substitutions states
  const [localSubstitutions, setLocalSubstitutions] = useState<SubstitutionRule[]>([]);
  const { isDateClosed = () => false } = useApp();

  // A new recurrence applies from its service date, the start picked in the form. An edit applies from the day being viewed
  // (or from the recurrence's start, when later), or from the start picked in the form.
  const original = task as RecurrentTask | null;
  const initialStart = !original
    ? ''
    : recurrenceStart(original) > defaultDate
      ? recurrenceStart(original)
      : defaultDate;
  const [editStart, setEditStart] = useState('');
  const startFrom = original ? editStart || initialStart : date;

  const setRange = (start: string, end: string) => {
    setEditStart(start);
    // The pattern (which weeks, or week of the month) counts from the service date: a new
    // start replaces it, and the start the form opened with keeps it.
    setDate(original && start === initialStart ? original.date : start);
    setEndAt(end);
  };
  const isStartAllowed = (day: string) => (!original || day >= defaultDate) && !isDateClosed(day);
  const isKeptOccurrence = (day: string) => !!original && day < defaultDate && isRecurrenceOccurrence(original, day);

  /** The recurrence as set in the form, with the exceptions being edited. */
  const formSchedule = (): RecurrentTask => ({
    id: task?.id ?? '',
    teamId: null,
    date,
    startHour,
    duration,
    isRecurrent: true,
    recurrenceType,
    recurrenceWeekdays,
    startFrom,
    endAt: endAt || undefined,
    exceptions: {
      exclusions: localExceptions.map((d) => ({ id: d, date: d })),
      substitutions: localSubstitutions,
    },
  });

  const offScheduleDays = additionalDays(formSchedule()).filter((d) => !isKeptOccurrence(d));

  const dayStatus = (day: string): RecurrenceDayStatus | null => {
    if (isKeptOccurrence(day) || isRecurrenceOccurrence(formSchedule(), day)) {
      return localExceptions.includes(day) ? 'cancelled' : 'scheduled';
    }
    if (offScheduleDays.includes(day)) return 'additional';
    // A substitution left from before an edit made the recurrence start later
    return localSubstitutions.some((s) => s.date === day) ? 'scheduled' : null;
  };

  // Keep calendars in sync with the current task date ("mês da tela")
  useEffect(() => {
    if (startFrom) {
      const parts = startFrom.split('-').map(Number);
      if (parts.length === 3) {
        const y = parts[0];
        const m = parts[1] - 1;
        setPreviewYear(y);
        setPreviewMonth(m);
        setExclusaoYear(y);
        setExclusaoMonth(m);
      }
    }
  }, [startFrom]);

  // ZIP Export States
  const [isExporting, setIsExporting] = useState(false);

  const handleDownloadZip = async () => {
    try {
      setIsExporting(true);
      setErrorMsg(null);
      const zip = new JSZip();

      const folderName = `task_${clientId !== 'none' ? clientId : 'new'}_config`;
      const folder = zip.folder(folderName);

      if (!folder) {
        throw new Error('Não foi possível criar a pasta no arquivo ZIP.');
      }

      // Add each state in a separate JSON file
      folder.file('clientId.json', JSON.stringify(clientId, null, 2));
      folder.file('clientName.json', JSON.stringify(clients.find(c => c.id === clientId)?.name || '', null, 2));
      folder.file('teamId.json', JSON.stringify(teamId, null, 2));
      folder.file('teamName.json', JSON.stringify(teams.find(t => t.id === teamId)?.name || 'unassigned', null, 2));
      folder.file('date.json', JSON.stringify(date, null, 2));
      folder.file('startHour.json', JSON.stringify(startHour, null, 2));
      folder.file('duration.json', JSON.stringify(duration, null, 2));
      folder.file('clientNotes.json', JSON.stringify(clientNotes, null, 2));
      folder.file('isRecurrent.json', JSON.stringify(isRecurrent, null, 2));
      folder.file('recurrenceType.json', JSON.stringify(recurrenceType, null, 2));
      folder.file('recurrenceWeekdays.json', JSON.stringify(recurrenceWeekdays, null, 2));
      folder.file('endAt.json', JSON.stringify(endAt, null, 2));
      folder.file('exceptions.json', JSON.stringify(localExceptions, null, 2));
      folder.file('dateSubstitutions.json', JSON.stringify(localSubstitutions, null, 2));
      folder.file('showExceptionsStep.json', JSON.stringify(showExceptionsStep, null, 2));

      const blob = await zip.generateAsync({ type: 'blob' });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${folderName}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(`Erro ao gerar o arquivo ZIP: ${err.message || err}`);
    } finally {
      setIsExporting(false);
    }
  };

  const getTodayString = (): string => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const addDateToExceptions = (dateToAdd: string) => {
    if (!dateToAdd) return;
    if (localExceptions.includes(dateToAdd)) {
      setErrorMsg(`A data ${formatFriendlyDate(dateToAdd)} já está na lista de exceções.`);
      return;
    }
    setLocalExceptions((prev) => [...prev, dateToAdd].sort());
    setErrorMsg(null);
  };

  const toggleDateInExceptions = (dateToToggle: string) => {
    if (!dateToToggle) return;
    // A substituted day can be cancelled too: the exclusion overrides its substitution task.
    if (localExceptions.includes(dateToToggle)) {
      setLocalExceptions((prev) => prev.filter((d) => d !== dateToToggle));
      setErrorMsg(null);
    } else {
      setLocalExceptions((prev) => [...prev, dateToToggle].sort());
      setErrorMsg(null);
    }
  };

  /** Adds or removes a substitution (its task is made on save, from the recurrence's options). */
  const toggleSubstitution = (dateStr: string) => {
    if (localSubstitutions.some((s) => s.date === dateStr)) {
      setLocalSubstitutions((prev) => prev.filter((s) => s.date !== dateStr));
      setErrorMsg(null);
      return;
    }
    if (isDateClosed(dateStr)) {
      setErrorMsg(`Não é possível adicionar uma tarefa no dia ${formatFriendlyDate(dateStr)}: o mês dele está fechado.`);
      return;
    }
    setLocalSubstitutions((prev) =>
      [...prev, { id: 'sub-' + Math.random().toString(36).substr(2, 9), taskId: '', date: dateStr }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setErrorMsg(null);
  };

  const toggleExceptionDay = (dateStr: string) => {
    if (!dateStr) return;
    // An occurrence, substituted or not (shown as a normal day), toggles its exclusion.
    if (isKeptOccurrence(dateStr) || isRecurrenceOccurrence(formSchedule(), dateStr)) {
      toggleDateInExceptions(dateStr);
    } else {
      toggleSubstitution(dateStr);
    }
  };

  const getShortFriendly = (dStr: string) => {
    if (!dStr) return '';
    const f = formatFriendlyDate(dStr);
    return f.includes(',') ? f.split(',')[1].trim() : f;
  };

  // Synchronize form state when modal opens or standard values change
  useEffect(() => {
    if (task) {
      const recTask = task as RecurrentTask;
      setTeamId(task.teamId || 'unassigned');
      setClientId(task.clientId || 'none');
      setDate(task.date);
      setEditStart('');
      setStartHour(task.startHour);
      setDuration(task.duration);
      setClientNotes(task.clientNotes || '');

      // Load recurrence
      setIsRecurrent(true);
      setRecurrenceType(recTask.recurrenceType || 'semanal');
      // Saved without weekdays: it repeats on its service date's
      setRecurrenceWeekdays(
        recTask.recurrenceWeekdays?.length ? recTask.recurrenceWeekdays : task.date ? [weekdayOf(task.date)] : []
      );
      setEndAt(recTask.endAt || recTask.validUntil || '');

      // Load exceptions
      const globalExceptions = exceptRecurrentTasks
        .filter((exc) => (exc as any).recurrentTaskId === task.id)
        .map((exc) => exc.date);
      const localCancels = recTask.exceptions?.exclusions?.map((exc) => exc.date) || [];
      const taskExceptions = Array.from(
        new Set([...globalExceptions, ...localCancels])
      );
      setLocalExceptions(taskExceptions);

      // Load substitutions
      const taskSubstitutions = recTask.exceptions?.substitutions || [];
      setLocalSubstitutions(taskSubstitutions);
    } else {
      setTeamId(defaultTeamId || 'unassigned');
      setClientId('none');
      setDate(defaultDate);
      setStartHour(defaultHour);
      setDuration(defaultDuration);
      setClientNotes('');

      // Reset recurrence with current weekday preselected
      setIsRecurrent(true);
      setRecurrenceType('semanal');
      setEndAt('');
      if (defaultDate) {
        setRecurrenceWeekdays([weekdayOf(defaultDate)]);
      } else {
        setRecurrenceWeekdays([]);
      }
      setLocalExceptions([]);
      setLocalSubstitutions([]);
    }
    setNewExceptionDate(defaultDate || '');
  }, [task, isOpen, defaultDate, defaultTeamId, defaultHour, defaultDuration, exceptRecurrentTasks]);

  // Reset step to valid range if recurrence is disabled
  useEffect(() => {
    if (!isRecurrent) {
      if (currentStep === 4) {
        setCurrentStep(3);
      } else if (currentStep === 3) {
        setCurrentStep(2);
      }
    }
  }, [isRecurrent, currentStep]);

  const handleNextStep = () => {
    if (clientId === 'none') {
      setErrorMsg('Por favor, selecione o cliente residencial para o serviço.');
      return;
    }
    setErrorMsg(null);
    setCurrentStep(2);
  };

  const endError = 'A data de fim não pode ser anterior à data de início.';

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (currentStep === 1) {
      handleNextStep();
      return;
    }

    if (currentStep === 2 && isRecurrent) {
      if (isRecurrent && recurrenceWeekdays.length === 0) {
        setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência.');
        return;
      }
      if (isRecurrent && endAt && endAt < startFrom) {
        setErrorMsg(endError);
        return;
      }
      setErrorMsg(null);
      setCurrentStep(3);
      return;
    }

    if (clientId === 'none') {
      setErrorMsg('Por favor, selecione o cliente residencial para o serviço.');
      return;
    }

    if (isRecurrent && recurrenceWeekdays.length === 0) {
      setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência.');
      return;
    }

    if (isRecurrent && endAt && endAt < startFrom) {
      setErrorMsg(endError);
      return;
    }

    // Recurrence and substitutions are independent: changing the schedule keeps every
    // substitution (on an occurrence it takes its place; elsewhere it is an additional day).
    const schedule = formSchedule();
    // An exclusion left on a date that is no longer an occurrence (e.g. its weekday was
    // removed) cancels nothing and can't be clicked anymore: it is dropped.
    const exclusionDates = isRecurrent ? localExceptions.filter((d) => isKeptOccurrence(d) || isRecurrenceOccurrence(schedule, d)) : [];

    const assignedTeamId = teamId === 'unassigned' ? null : teamId;
    const assignedClientId = clientId === 'none' ? null : clientId;

    const success = onSave({
      ...(task && { id: task.id }),
      teamId: assignedTeamId,
      date,
      startHour,
      duration,
      clientId: assignedClientId,
      clientNotes: clientNotes.trim(),
      isRecurrent,
      employees: task?.employees || [],
      ...(isRecurrent && {
        recurrenceType,
        recurrenceWeekdays,
        startFrom,
        endAt: endAt || undefined,
        validUntil: endAt || undefined,
        exceptions: {
          // Copies: saving fills in each rule's taskId.
          substitutions: localSubstitutions.map((sub) => ({ ...sub })),
          exclusions: exclusionDates.map(d => ({
            id: 'exc-' + Math.random().toString(36).substr(2, 9),
            date: d
          }))
        }
      }),
    }, exclusionDates);

    if (success) {
      onClose();
    } else {
      setErrorMsg('Erro de conflito de funcionário! Um ou mais funcionários já estão escalados para outra tarefa no mesmo horário.');
    }
  };

  // Generate hours for dropdown (6:00 to 18:30)
  const hourSlots = getTimeSlots(6, 19, 0.5);

  const baseOptions = Array.from({ length: 26 }, (_, i) => {
    const val = (i + 1) * 0.5;
    const hours = Math.floor(val);
    const mins = (val % 1) * 60;
    let label = '';
    if (hours > 0 && mins > 0) {
      label = `${hours}h 30m`;
    } else if (hours > 0) {
      label = hours === 1 ? '1 hora' : `${hours} horas`;
    } else {
      label = `${mins} min`;
    }
    return { label, value: val };
  });

  const durationOptions = [...baseOptions];
  if (duration !== undefined && !baseOptions.some(opt => opt.value === duration)) {
    const hours = Math.floor(duration);
    const mins = Math.round((duration % 1) * 60);
    let label = '';
    if (hours > 0 && mins > 0) {
      label = `${hours}h ${mins}m`;
    } else if (hours > 0) {
      label = hours === 1 ? '1 hora' : `${hours} horas`;
    } else {
      label = `${mins} min`;
    }
    const insertIdx = durationOptions.findIndex(opt => opt.value > duration);
    if (insertIdx !== -1) {
      durationOptions.splice(insertIdx, 0, { label, value: duration });
    } else {
      durationOptions.push({ label, value: duration });
    }
  }

  return (
    <RecurrenceContext.Provider
      value={{
        clientNotes,
        setClientNotes,
        teamId,
        setTeamId,
        clientId,
        setClientId,
        date,
        startHour,
        setStartHour,
        duration,
        setDuration,

        isRecurrent,
        setIsRecurrent,
        recurrenceType,
        setRecurrenceType,
        recurrenceWeekdays,
        setRecurrenceWeekdays,
        startFrom,
        endAt,
        setRange,
        isStartAllowed,
        isKeptOccurrence,
        dayStatus,
        showExceptionsStep,

        localExceptions,
        setLocalExceptions,
        newExceptionDate,
        setNewExceptionDate,

        localSubstitutions,

        isExporting,
        handleDownloadZip,
        addDateToExceptions,
        toggleDateInExceptions,
        toggleExceptionDay,
        additionalDays: offScheduleDays,
        getShortFriendly,
        handleSubmit,
        handleNextStep,
        getTodayString,
        hourSlots,
        durationOptions,
        WEEKDAY_ORDER,
      }}
    >
      {children}
    </RecurrenceContext.Provider>
  );
}

export function useRecurrence() {
  const context = useContext(RecurrenceContext);
  if (!context) {
    throw new Error('useRecurrence must be used within a RecurrenceProvider');
  }
  return context;
}
