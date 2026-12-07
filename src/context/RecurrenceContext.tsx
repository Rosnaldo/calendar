import React, { createContext, useContext, useState, useEffect } from 'react';
import JSZip from 'jszip';
import { RecurrentTask, Weekday, SubstitutionRule } from '../types';
import { getTimeSlots, formatFriendlyDate } from '../utils';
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

interface RecurrenceContextType {
  // Task form state
  clientNotes: string;
  setClientNotes: React.Dispatch<React.SetStateAction<string>>;
  teamId: string;
  setTeamId: React.Dispatch<React.SetStateAction<string>>;
  clientId: string;
  setClientId: React.Dispatch<React.SetStateAction<string>>;
  date: string;
  setDate: React.Dispatch<React.SetStateAction<string>>;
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
  limiteDate: string;
  setLimiteDate: React.Dispatch<React.SetStateAction<string>>;
  showExceptionsStep: boolean;

  localExceptions: string[];
  setLocalExceptions: React.Dispatch<React.SetStateAction<string[]>>;
  newExceptionDate: string;
  setNewExceptionDate: React.Dispatch<React.SetStateAction<string>>;

  localSubstitutions: SubstitutionRule[];
  setLocalSubstitutions: React.Dispatch<React.SetStateAction<SubstitutionRule[]>>;
  newSubNewDate: string;
  setNewSubNewDate: React.Dispatch<React.SetStateAction<string>>;

  // Actions & derived values
  isExporting: boolean;
  handleDownloadZip: () => Promise<void>;
  addDateToExceptions: (dateToAdd: string) => void;
  toggleDateInExceptions: (dateToToggle: string) => void;
  toggleSubstitutionOriginalDate: (dateStr: string) => void;
  isSubstitutionDateSelectable: (targetDate: string, originalDate: string) => boolean;
  updateSubstitutionNewDate: (subId: string, newDate: string) => void;
  getShortFriendly: (dStr: string) => string;
  handleSubmit: (e?: React.FormEvent) => void;
  handleNextStep: () => void;
  getTodayString: () => string;
  serviceDateWeekday: Weekday | null;
  hourSlots: number[];
  durationOptions: { label: string; value: number }[];
  WEEKDAY_ORDER: Weekday[];
}

const RecurrenceContext = createContext<RecurrenceContextType | undefined>(undefined);

export function RecurrenceProvider({ children }: { children: React.ReactNode }) {
  const { TODAY_DATE } = useApp();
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
    exceptRecurrentTasks,
    currentStep,
    setCurrentStep,
    setErrorMsg,
    setPreviewYear,
    setPreviewMonth,
    setExclusaoYear,
    setExclusaoMonth,
    setSubstituicaoYear,
    setSubstituicaoMonth,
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
  const [limiteDate, setLimiteDate] = useState('');
  const showExceptionsStep = isRecurrent;

  // Exceptions states
  const [localExceptions, setLocalExceptions] = useState<string[]>([]);
  const [newExceptionDate, setNewExceptionDate] = useState('');

  // Date substitutions states
  const [localSubstitutions, setLocalSubstitutions] = useState<SubstitutionRule[]>([]);
  const [newSubNewDate, setNewSubNewDate] = useState('');

  // Keep calendars in sync with the current task date ("mês da tela")
  useEffect(() => {
    if (date) {
      const parts = date.split('-').map(Number);
      if (parts.length === 3) {
        const y = parts[0];
        const m = parts[1] - 1;
        setPreviewYear(y);
        setPreviewMonth(m);
        setExclusaoYear(y);
        setExclusaoMonth(m);
        setSubstituicaoYear(y);
        setSubstituicaoMonth(m);
      }
    }
  }, [date]);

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
      folder.file('limiteDate.json', JSON.stringify(limiteDate, null, 2));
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
    // Data de cancelamento não pode ser uma data substituída ou substituta
    const isSubstituted = localSubstitutions.some((sub) => sub.originalDate === dateToToggle);
    const isSubstitute = localSubstitutions.some((sub) => sub.newDate === dateToToggle);
    if (isSubstituted || isSubstitute) {
      setErrorMsg(`A data do dia ${formatFriendlyDate(dateToToggle)} possui uma substituição vinculada. Remova a substituição antes de poder cancelá-la.`);
      return;
    }

    if (localExceptions.includes(dateToToggle)) {
      setLocalExceptions((prev) => prev.filter((d) => d !== dateToToggle));
      setErrorMsg(null);
    } else {
      setLocalExceptions((prev) => [...prev, dateToToggle].sort());
      setErrorMsg(null);
    }
  };

  const toggleSubstitutionOriginalDate = (dateStr: string) => {
    if (!dateStr) return;
    // Data substituída não pode ser uma data de cancelamento
    if (localExceptions.includes(dateStr)) {
      setErrorMsg(`O dia ${formatFriendlyDate(dateStr)} está marcado como cancelamento/exclusão. Remova o cancelamento antes de realizar a substituição.`);
      return;
    }

    if (localSubstitutions.some((sub) => sub.originalDate === dateStr)) {
      setLocalSubstitutions((prev) => prev.filter((sub) => sub.originalDate !== dateStr));
      setErrorMsg(null);
    } else {
      setLocalSubstitutions((prev) => [
        ...prev,
        {
          id: 'sub-' + Math.random().toString(36).substr(2, 9),
          taskId: '',
          originalDate: dateStr,
          newDate: '',
        },
      ]);
      setErrorMsg(null);
    }
  };

  const updateSubstitutionNewDate = (subId: string, newDate: string) => {
    const sub = localSubstitutions.find((s) => s.id === subId);
    if (!sub) return;
    if (newDate && limiteDate && newDate > limiteDate) {
      setErrorMsg(`A data substituta ${formatFriendlyDate(newDate)} não pode ser posterior à data limite ${formatFriendlyDate(limiteDate)}.`);
      return;
    }
    if (newDate && !isSubstitutionDateSelectable(newDate, sub.originalDate)) {
      setErrorMsg(`A data ${formatFriendlyDate(newDate)} não está disponível para substituir a ocorrência do dia ${formatFriendlyDate(sub.originalDate)}.`);
      return;
    }
    setLocalSubstitutions((prev) => prev.map((s) => (s.id === subId ? { ...s, newDate } : s)));
    setErrorMsg(null);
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
      setStartHour(task.startHour);
      setDuration(task.duration);
      setClientNotes(task.clientNotes || '');

      // Load recurrence
      setIsRecurrent(true);
      setRecurrenceType(recTask.recurrenceType || 'semanal');
      setRecurrenceWeekdays(recTask.recurrenceWeekdays || []);
      setLimiteDate(recTask.limiteDate || recTask.validUntil || '');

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
      setDuration(1.0);
      setClientNotes('');

      // Reset recurrence with current weekday preselected
      setIsRecurrent(true);
      setRecurrenceType('semanal');
      setLimiteDate('');
      if (defaultDate) {
        const dateParts = defaultDate.split('-').map(Number);
        const dayOfWeekIdx = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).getUTCDay();
        const dayOfWeek = WEEKDAY_ORDER[dayOfWeekIdx];
        setRecurrenceWeekdays([dayOfWeek]);
      } else {
        setRecurrenceWeekdays([]);
      }
      setLocalExceptions([]);
      setLocalSubstitutions([]);
    }
    setNewExceptionDate(defaultDate || '');
    setNewSubNewDate(defaultDate || '');
  }, [task, isOpen, defaultDate, defaultTeamId, defaultHour, exceptRecurrentTasks]);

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

  // Get the weekday of the main service date
  const serviceDateWeekday = (() => {
    if (!date) return null;
    const dateParts = date.split('-').map(Number);
    if (dateParts.length === 3) {
      const dayOfWeekIdx = new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).getUTCDay();
      return WEEKDAY_ORDER[dayOfWeekIdx] || null;
    }
    return null;
  })();

  // Se a frequência for semanal, garante que o dia da semana correspondente à data do serviço venha habilitado.
  useEffect(() => {
    if (recurrenceType === 'semanal' && serviceDateWeekday) {
      setRecurrenceWeekdays((prev) => {
        if (prev.includes(serviceDateWeekday)) return prev;
        const next = [...prev, serviceDateWeekday];
        return next.sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b));
      });
    }
  }, [serviceDateWeekday, recurrenceType, currentStep]);

  const isSubstitutionDateSelectable = (targetDate: string, originalDate: string): boolean => {
    // 1. Não pode ser um dia já passado
    if (targetDate < TODAY_DATE) return false;

    // 2. Não pode ser posterior à data limite da recorrência
    if (limiteDate && targetDate > limiteDate) return false;

    // 3. Não pode ser uma data de cancelamento/exclusão
    if (localExceptions.includes(targetDate)) return false;

    // Parse target and original
    const [tY, tM, tD] = targetDate.split('-').map(Number);
    const [oY, oM, oD] = originalDate.split('-').map(Number);

    if (recurrenceType === 'semanal') {
      const getStartOfWeekStr = (dateStr: string) => {
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        const day = date.getUTCDay(); // 0 is Sunday
        const diff = date.getUTCDate() - day;
        const startOfWeek = new Date(Date.UTC(y, m - 1, diff));
        const sY = startOfWeek.getUTCFullYear();
        const sM = String(startOfWeek.getUTCMonth() + 1).padStart(2, '0');
        const sD = String(startOfWeek.getUTCDate()).padStart(2, '0');
        return `${sY}-${sM}-${sD}`;
      };

      return getStartOfWeekStr(targetDate) === getStartOfWeekStr(originalDate);
    }

    if (recurrenceType === 'quinzenal') {
      // Mesma quinzena do mesmo mês e ano:
      // Primeira quinzena: 1 a 15
      // Segunda quinzena: 16 até o fim do mês
      if (tY !== oY || tM !== oM) return false;
      const isOriginalInFirstHalf = oD <= 15;
      const isTargetInFirstHalf = tD <= 15;
      return isOriginalInFirstHalf === isTargetInFirstHalf;
    }

    if (recurrenceType === 'mensal') {
      // Mesmo mês e ano
      return tY === oY && tM === oM;
    }

    return true;
  };

  const handleNextStep = () => {
    if (clientId === 'none') {
      setErrorMsg('Por favor, selecione o cliente residencial para o serviço.');
      return;
    }
    setErrorMsg(null);
    setCurrentStep(2);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (currentStep === 1) {
      handleNextStep();
      return;
    }

    if (currentStep === 2 && isRecurrent) {
      if (isRecurrent && recurrenceType === 'semanal' && recurrenceWeekdays.length === 0) {
        setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência semanal.');
        return;
      }
      if (isRecurrent && limiteDate && date && limiteDate < date) {
        setErrorMsg('A data limite não pode ser anterior à data do serviço.');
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

    if (isRecurrent && recurrenceType === 'semanal' && recurrenceWeekdays.length === 0) {
      setErrorMsg('Por favor, selecione pelo menos um dia da semana para a recorrência semanal.');
      return;
    }

    if (isRecurrent && limiteDate && date && limiteDate < date) {
      setErrorMsg('A data limite não pode ser anterior à data do serviço.');
      return;
    }

    if (isRecurrent && localSubstitutions.length > 0) {
      for (const sub of localSubstitutions) {
        if (!sub.newDate) {
          setErrorMsg(`Por favor, selecione a nova data substituta para a ocorrência do dia ${formatFriendlyDate(sub.originalDate)}.`);
          return;
        }
        if (limiteDate && sub.newDate > limiteDate) {
          setErrorMsg(`A data substituta ${formatFriendlyDate(sub.newDate)} não pode ser posterior à data limite ${formatFriendlyDate(limiteDate)}.`);
          return;
        }
      }
    }

    if (isRecurrent) {
      for (const exc of localExceptions) {
        const isSubOrig = localSubstitutions.some(sub => sub.originalDate === exc);
        const isSubNew = localSubstitutions.some(sub => sub.newDate === exc);
        if (isSubOrig || isSubNew) {
          setErrorMsg(`Conflito de datas: O dia ${formatFriendlyDate(exc)} está marcado como cancelado/excluido e também possui uma substituição ativa. Remova um deles para continuar.`);
          return;
        }
      }
    }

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
        recurrenceWeekdays: recurrenceType === 'semanal' ? recurrenceWeekdays : undefined,
        limiteDate: limiteDate || undefined,
        validUntil: limiteDate || undefined,
        exceptions: {
          substitutions: localSubstitutions,
          exclusions: localExceptions.map(d => ({
            id: 'exc-' + Math.random().toString(36).substr(2, 9),
            date: d
          }))
        }
      }),
    }, isRecurrent ? localExceptions : []);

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
        setDate,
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
        limiteDate,
        setLimiteDate,
        showExceptionsStep,

        localExceptions,
        setLocalExceptions,
        newExceptionDate,
        setNewExceptionDate,

        localSubstitutions,
        setLocalSubstitutions,
        newSubNewDate,
        setNewSubNewDate,

        isExporting,
        handleDownloadZip,
        addDateToExceptions,
        toggleDateInExceptions,
        toggleSubstitutionOriginalDate,
        isSubstitutionDateSelectable,
        updateSubstitutionNewDate,
        getShortFriendly,
        handleSubmit,
        handleNextStep,
        getTodayString,
        serviceDateWeekday,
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
