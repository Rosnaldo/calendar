import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Task } from '../../types';
import { isTaskOnDate } from '../../utils';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import { useApp } from '../../context/AppContext';
import TodayTag from '../TodayTag';

interface InlineCalendarProps {
  year: number;
  month: number;
  onMonthChange: (updater: (prev: number) => number) => void;
  mode: 'exclusion' | 'substitution' | 'preview';
  onDayClick?: (dateStr: string) => void;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DAYS_OF_WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function InlineCalendar({
  year,
  month,
  onMonthChange,
  mode,
  onDayClick,
}: InlineCalendarProps) {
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
    limiteDate,
    localExceptions = [],
    localSubstitutions = [],
  } = useRecurrence();
  const { TODAY_DATE } = useApp();
  const todayStr = TODAY_DATE || new Date().toISOString().split('T')[0];
  
  const handlePrevMonth = () => {
    onMonthChange((prev) => {
      if (prev === 0) {
        return 11;
      }
      return prev - 1;
    });
  };

  const handleNextMonth = () => {
    onMonthChange((prev) => {
      if (prev === 11) {
        return 0;
      }
      return prev + 1;
    });
  };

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

  // Base recurrence task mock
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
    limiteDate: limiteDate || undefined,
    validUntil: limiteDate || undefined,
    exceptions: {
      exclusions: mode === 'preview' ? localExceptions.map(d => ({ date: d })) : [],
      substitutions: mode === 'preview' ? localSubstitutions : [],
    },
  } as unknown as Task;

  return (
    <div className="border border-slate-200/80 rounded-2xl p-3.5 font-sans select-none bg-white" id={`inline-calendar-${mode}`}>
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

          const isSameDaySubstitution = localSubstitutions.some((sub) => sub.originalDate === dateStr && sub.originalDate === sub.newDate);
          const isActive = isTaskOnDate(mockTask, dateStr) || isSameDaySubstitution;
          const isExceptionCancelled = localExceptions.includes(dateStr);
          const isSubstitutionOriginal = localSubstitutions.some((sub) => sub.originalDate === dateStr && sub.originalDate !== sub.newDate);
          const isSubstitutionNew = localSubstitutions.some((sub) => sub.newDate === dateStr && sub.originalDate !== sub.newDate);

          let dayStyle = "text-slate-700 border-slate-50 hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 cursor-pointer";
          let titleText = `${item.day}/${targetMonth + 1}/${targetYear}`;
          let isSelectable = true;

          if (mode === 'exclusion') {
            const isBaseSelectable = isTaskOnDate({ ...mockTask, exceptions: { exclusions: [], substitutions: [] } } as unknown as Task, dateStr);
            isSelectable = isBaseSelectable;
            if (isSameDaySubstitution) {
              isSelectable = false;
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-default opacity-50";
              titleText += " - Substituição Coincidente (Não cancelável)";
            } else if (isSubstitutionNew) {
              isSelectable = false;
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-default opacity-50";
              titleText += " - Nova Data Substituta (Substituto - Não cancelável)";
            } else if (isSubstitutionOriginal) {
              isSelectable = false;
              dayStyle = "bg-orange-50 text-orange-600 line-through border-orange-200 font-extrabold cursor-default opacity-50";
              titleText += " - Substituído (Não cancelável)";
            } else if (!isBaseSelectable) {
              dayStyle = item.isCurrentMonth ? "text-slate-400 border-transparent cursor-not-allowed opacity-40 font-normal" : "text-slate-300 border-transparent cursor-not-allowed opacity-40 font-normal";
              titleText += " - Fora da recorrência (Não clicável)";
            } else if (isExceptionCancelled) {
              dayStyle = "bg-rose-50 text-rose-600 line-through border-rose-300 font-extrabold cursor-pointer hover:bg-rose-100/50";
              titleText += " - Cancelado (Clique para reativar)";
            } else {
              dayStyle = "bg-slate-800 text-white font-extrabold border-slate-800 cursor-pointer hover:bg-slate-700 hover:border-slate-700";
              titleText += " - Agendado (Clique para cancelar)";
            }
          } else if (mode === 'substitution') {
            const isBaseSelectable = isTaskOnDate({ ...mockTask, exceptions: { exclusions: [], substitutions: [] } } as unknown as Task, dateStr);
            isSelectable = isBaseSelectable;
            if (isSameDaySubstitution) {
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-pointer hover:bg-slate-700 hover:border-orange-500";
              titleText += " - Substituição Coincidente (Clique para remover)";
            } else if (isSubstitutionNew) {
              isSelectable = false;
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-default";
              titleText += " - Nova Data Substituta (Substituto)";
            } else if (isExceptionCancelled) {
              isSelectable = false;
              dayStyle = "bg-transparent text-rose-600 line-through border-rose-300 font-extrabold cursor-default opacity-50";
              titleText += " - Cancelado (Exceção)";
            } else if (!isBaseSelectable) {
              dayStyle = item.isCurrentMonth ? "text-slate-400 border-transparent cursor-not-allowed opacity-40 font-normal" : "text-slate-300 border-transparent cursor-not-allowed opacity-40 font-normal";
              titleText += " - Fora da recorrência (Não clicável)";
            } else if (isSubstitutionOriginal) {
              dayStyle = "bg-orange-50 text-orange-600 line-through border-orange-200 font-extrabold cursor-pointer hover:bg-orange-100/80";
              titleText += " - Selecionado para Substituição (Clique para remover)";
            } else {
              dayStyle = "bg-slate-800 text-white font-extrabold border-slate-800 cursor-pointer hover:bg-slate-700 hover:border-slate-700";
              titleText += " - Agendado (Clique para substituir esta data)";
            }
          } else if (mode === 'preview') {
            isSelectable = false;
            dayStyle = item.isCurrentMonth ? "text-slate-700 border-slate-50 hover:bg-slate-100 hover:border-slate-200 hover:text-slate-900 cursor-default" : "text-slate-200 border-transparent cursor-default";
            
            if (isSameDaySubstitution) {
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-default";
            } else if (isSubstitutionNew) {
              dayStyle = "bg-slate-800 text-white font-extrabold border-orange-500 cursor-default";
            } else if (isActive) {
              dayStyle = isRecurrent
                ? "bg-slate-800 text-white font-extrabold border-slate-800 cursor-default"
                : "bg-blue-600 text-white font-extrabold border-blue-600 cursor-default";
            } else if (isExceptionCancelled) {
              dayStyle = "bg-rose-50/50 text-rose-600 line-through border-rose-300/60 font-bold cursor-default";
            } else if (isSubstitutionOriginal) {
              dayStyle = "bg-orange-50 text-orange-600 line-through border-orange-200/60 font-bold cursor-default";
            }

            titleText += `${isSameDaySubstitution ? ' - Substituição Coincidente' : ''}${isActive && !isSameDaySubstitution ? ' - Serviço Agendado' : ''}${isExceptionCancelled ? ' - Cancelamento Exceção' : ''}${isSubstitutionNew ? ' - Nova Data Substituta' : ''}${isSubstitutionOriginal ? ' - Data Substituída (Cancelada)' : ''}`;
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
                <TodayTag isSelected={isActive || isSubstitutionNew} className="z-10" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
