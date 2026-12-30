import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnyTask, RecurrentTask, Task } from '../../types';
import { isEarlierOccurrence, isTaskOnDate } from '../../utils';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import { useApp } from '../../context/AppContext';
import TodayTag from '../TodayTag';

interface InlineCalendarProps {
  year: number;
  month: number;
  /**
   * The month shown after the arrows: its year and month (0-11), turning the year
   * at December/January. Callers just store both.
   */
  onMonthChange: (year: number, month: number) => void;
  mode: 'exclusion' | 'preview';
  onDayClick?: (dateStr: string) => void;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DAYS_OF_WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** The recurrence calendar of the modal, fed from its form state. */
export default function InlineCalendar(props: InlineCalendarProps) {
  const {
    task,
    readOnly = false,
  } = useRecurrenceModal();
  const {
    clientId,
    teamId,
    date,
    startHour,
    duration,
    clientNotes,
    isRecurrent,
    recurrenceType,
    recurrenceWeekdays,
    startFrom,
    endAt,
    localExceptions = [],
    localSubstitutions = [],
    isKeptOccurrence,
  } = useRecurrence();
  const { TODAY_DATE, isDateClosed } = useApp();

  const mockTask = {
    id: task?.id || 'temp-id',
    clientId,
    teamId,
    date,
    startHour,
    duration,
    clientNotes,
    isRecurrent,
    recurrenceType,
    recurrenceWeekdays,
    startFrom,
    endAt: endAt || undefined,
    validUntil: endAt || undefined,
  } as unknown as Task;

  return (
    <CalendarGrid
      {...props}
      task={mockTask}
      exclusions={localExceptions}
      substitutions={localSubstitutions.map((sub) => sub.date)}
      isKeptOccurrence={isKeptOccurrence}
      todayStr={TODAY_DATE}
      isDateClosed={isDateClosed}
      readOnly={readOnly}
    />
  );
}

interface CalendarGridProps extends InlineCalendarProps {
  /** The task whose occurrences are shown (its own exceptions are ignored). */
  task: AnyTask;
  /** Cancelled dates (YYYY-MM-DD). */
  exclusions?: string[];
  /**
   * Substituted dates (YYYY-MM-DD). On an occurrence, or on a day before the recurrence's
   * start that follows its pattern, they show as a normal day (the substitution only changes
   * its options); elsewhere, as an additional day.
   */
  substitutions?: string[];
  /** Occurrences out of the task's schedule that stay as they are (see RecurrenceContext). */
  isKeptOccurrence?: (date: string) => boolean;
  todayStr?: string;
  /** Days of closed months: frozen in history, so the exceptions calendar can't change them. */
  isDateClosed?: (date: string) => boolean;
  readOnly?: boolean;
  id?: string;
}

/** A month grid of a task's occurrences, without any context: usable outside the modal. */
export function CalendarGrid({
  year,
  month,
  onMonthChange,
  mode,
  onDayClick,
  task,
  exclusions = [],
  substitutions = [],
  isKeptOccurrence = () => false,
  todayStr: today,
  isDateClosed = () => false,
  readOnly = false,
  id,
}: CalendarGridProps) {
  const todayStr = today || new Date().toISOString().split('T')[0];
  const isRecurrent = !!(task as { isRecurrent?: boolean }).isRecurrent;
  const localExceptions = exclusions;

  // From the year and month shown, not from state updaters: an updater may run more than
  // once (React does so in dev), which turned the year more than once (Dec/2025 → Jan/2028).
  const handlePrevMonth = () => (month === 0 ? onMonthChange(year - 1, 11) : onMonthChange(year, month - 1));
  const handleNextMonth = () => (month === 11 ? onMonthChange(year + 1, 0) : onMonthChange(year, month + 1));

  // Generate days grid
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  // Trailing days of previous month
  const prevMonthDaysCount = new Date(year, month, 0).getDate();
  const prevMonthDays = [];
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    prevMonthDays.push({
      day: prevMonthDaysCount - i,
      isCurrentMonth: false,
      monthOffset: -1,
    });
  }

  // Days of current month
  const currentMonthDays = [];
  for (let i = 1; i <= daysInMonth; i++) {
    currentMonthDays.push({
      day: i,
      isCurrentMonth: true,
      monthOffset: 0,
    });
  }

  // Leading days of next month to complete 42 cells grid
  const remainingCells = 42 - (prevMonthDays.length + currentMonthDays.length);
  const nextMonthDays = [];
  for (let i = 1; i <= remainingCells; i++) {
    nextMonthDays.push({
      day: i,
      isCurrentMonth: false,
      monthOffset: 1,
    });
  }

  const allDays = [...prevMonthDays, ...currentMonthDays, ...nextMonthDays];

  // The task with only the exceptions this calendar shows
  const mockTask = {
    ...task,
    exceptions: {
      exclusions: mode === 'preview' ? localExceptions.map(d => ({ date: d })) : [],
      // A substituted day is still an occurrence here: it shows and toggles like any other.
      substitutions: [],
    },
  } as unknown as Task;

  return (
    <div className="border border-slate-200/80 rounded-2xl p-3.5 font-sans select-none bg-white" id={id ?? `inline-calendar-${mode}`}>
      {/* Month Navigation Header */}
      <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
          title="Mês anterior"
        >
          <ChevronLeft size={16} />
        </button>

        <span className="text-xs font-bold text-slate-800 font-sans uppercase tracking-wider">
          {MONTHS[month]} {year}
        </span>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
          title="Próximo mês"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Weekdays Header */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {DAYS_OF_WEEK.map((d, idx) => (
          <span key={idx} className="text-[10px] font-bold text-slate-400 select-none uppercase tracking-wider w-full min-w-0">
            {d}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1">
        {allDays.map((item, idx) => {
          let targetYear = year;
          let targetMonth = month;
          if (item.monthOffset === -1) {
            targetMonth = month - 1;
            if (targetMonth < 0) {
              targetMonth = 11;
              targetYear--;
            }
          } else if (item.monthOffset === 1) {
            targetMonth = month + 1;
            if (targetMonth > 11) {
              targetMonth = 0;
              targetYear++;
            }
          }

          const formattedM = String(targetMonth + 1).padStart(2, '0');
          const formattedD = String(item.day).padStart(2, '0');
          const dateStr = `${targetYear}-${formattedM}-${formattedD}`;

          const isExceptionCancelled = localExceptions.includes(dateStr);
          const isKept = isKeptOccurrence(dateStr);
          const isSubstituted = substitutions.includes(dateStr);
          // An occurrence from before an edit made the recurrence start later: only its substitution is left.
          const isEarlier = !isKept && isSubstituted && isEarlierOccurrence(task as RecurrentTask, dateStr);
          const isActive = isTaskOnDate(mockTask, dateStr) || isEarlier || (isKept && !isExceptionCancelled);
          // An occurrence of the schedule alone, whatever its exceptions.
          const isOccurrence = isKept || isTaskOnDate({ ...mockTask, exceptions: { exclusions: [], substitutions: [] } } as unknown as Task, dateStr);
          // A substitution outside the occurrences: an additional day.
          const isAddition = isSubstituted && !isOccurrence && !isEarlier;

          let dayStyle = "text-slate-700 border-slate-50 hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 cursor-pointer";
          let titleText = `${item.day}/${targetMonth + 1}/${targetYear}`;
          let isSelectable = true;

          if (mode === 'exclusion') {
            const isBaseSelectable = isOccurrence;
            isSelectable = isBaseSelectable;
            if (isDateClosed(dateStr)) {
              // A closed month is frozen in history
              isSelectable = false;
              dayStyle = item.isCurrentMonth ? "text-slate-400 border-transparent cursor-not-allowed opacity-40 font-normal" : "text-slate-300 border-transparent cursor-not-allowed opacity-40 font-normal";
              titleText += " - Mês fechado (Não clicável)";
            } else if (isAddition) {
              isSelectable = true;
              dayStyle = "bg-sky-500 text-white font-extrabold border-sky-500 cursor-pointer hover:bg-sky-600 hover:border-sky-600";
              titleText += " - Tarefa adicional (Clique para remover)";
            } else if (isEarlier) {
              isSelectable = true;
              dayStyle = "bg-slate-800 text-white font-extrabold border-slate-800 cursor-pointer hover:bg-slate-700 hover:border-slate-700";
              titleText += " - Agendado (Clique para remover)";
            } else if (!isBaseSelectable) {
              // Out of the occurrences: a click adds an additional task on that day.
              isSelectable = true;
              dayStyle = item.isCurrentMonth
                ? "text-slate-400 border-dashed border-slate-200 font-normal cursor-pointer hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700"
                : "text-slate-300 border-dashed border-slate-100 font-normal cursor-pointer hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700";
              titleText += " - Fora da recorrência (Clique para adicionar uma tarefa)";
            } else if (isExceptionCancelled) {
              dayStyle = "bg-rose-50 text-rose-600 line-through border-rose-300 font-extrabold cursor-pointer hover:bg-rose-100/50";
              titleText += " - Cancelado (Clique para reativar)";
            } else {
              dayStyle = "bg-slate-800 text-white font-extrabold border-slate-800 cursor-pointer hover:bg-slate-700 hover:border-slate-700";
              titleText += " - Agendado (Clique para cancelar)";
            }
          } else if (mode === 'preview') {
            // With onDayClick a day is a link to it (e.g. the tooltip's calendar opens that day)
            isSelectable = !!onDayClick;
            const cursor = isSelectable ? 'cursor-pointer' : 'cursor-default';
            dayStyle = item.isCurrentMonth ? `text-slate-700 border-slate-50 hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 ${cursor}` : `text-slate-200 border-transparent ${cursor}`;
            
            if (isActive) {
              dayStyle = isRecurrent
                ? `bg-slate-800 text-white font-extrabold border-slate-800 ${cursor}`
                : `bg-blue-600 text-white font-extrabold border-blue-600 ${cursor}`;
            } else if (isAddition) {
              dayStyle = `bg-sky-500 text-white font-extrabold border-sky-500 ${cursor}`;
            } else if (isExceptionCancelled) {
              dayStyle = `bg-rose-50/50 text-rose-600 line-through border-rose-300/60 font-bold ${cursor}`;
            }

            titleText += `${isActive ? ' - Serviço Agendado' : ''}${isAddition && !isActive ? ' - Tarefa Adicional' : ''}${isExceptionCancelled ? ' - Cancelamento Exceção' : ''}${isSelectable ? ' (Clique para ir ao dia)' : ''}`;
          }

          const isToday = todayStr === dateStr;

          return (
            <button
              key={idx}
              type="button"
              disabled={(!isSelectable && mode !== 'preview') || readOnly}
              onClick={() => {
                if (isSelectable && !readOnly && onDayClick) {
                  onDayClick(dateStr);
                }
              }}
              className={`h-9 w-full min-w-0 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition border relative ${dayStyle}`}
              title={titleText}
            >
              <span className="text-[11px] leading-none z-10">{item.day}</span>
              {isToday && (
                <TodayTag isSelected={isActive || isAddition} className="z-10" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
