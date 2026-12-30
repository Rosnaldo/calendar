import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import TodayTag from '../TodayTag';
import RecurrenceLegend from './RecurrenceLegend';
import type { RecurrenceDayStatus } from '../../context/RecurrenceContext';

interface RangeCalendarProps {
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD, or '' with no end. */
  end: string;
  onChange: (start: string, end: string) => void;
  isStartSelectable: (date: string) => boolean;
  /** The recurrence's occurrences and exceptions, shown on their days. */
  dayStatus: (date: string) => RecurrenceDayStatus | null;
  todayStr?: string;
  readOnly?: boolean;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DAYS_OF_WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Same colors as the exceptions calendar
const STATUS: Record<RecurrenceDayStatus, { label: string; className: string }> = {
  scheduled: { label: 'Agendado', className: 'bg-slate-800 text-white font-extrabold' },
  cancelled: { label: 'Cancelado', className: 'bg-rose-50 text-rose-600 line-through font-extrabold' },
  additional: { label: 'Adicional', className: 'bg-sky-500 text-white font-extrabold' },
};

const toDisplay = (date: string) => date.split('-').reverse().join('/');

/**
 * Picks a range of days: a click sets the active end of it (start, then end). The end is
 * optional; without one the range goes on.
 */
export default function RangeCalendar({ start, end, onChange, isStartSelectable, dayStatus, todayStr, readOnly = false }: RangeCalendarProps) {
  const [active, setActive] = React.useState<'start' | 'end'>('start');
  const [{ year, month }, setShown] = React.useState(() => ({
    year: Number(start.slice(0, 4)),
    month: Number(start.slice(5, 7)) - 1,
  }));

  const showMonthOf = (date: string) => setShown({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) - 1 });
  const moveMonth = (by: 1 | -1) => {
    const d = new Date(Date.UTC(year, month + by, 1));
    setShown({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  };

  const selectField = (field: 'start' | 'end') => {
    setActive(field);
    const date = field === 'start' ? start : end;
    if (date) showMonthOf(date);
  };

  const isSelectable = (date: string) => (active === 'start' ? isStartSelectable(date) : date >= start);

  const selectDay = (date: string) => {
    if (active === 'start') {
      // An end before the new start is no longer valid
      onChange(date, end && end < date ? '' : end);
      setActive('end');
    } else {
      onChange(start, date);
    }
  };

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const field = (name: 'start' | 'end', label: string, value: string) => (
    <button
      id={`range-field-${name}`}
      type="button"
      disabled={readOnly}
      aria-pressed={active === name}
      onClick={() => selectField(name)}
      className={`flex-1 min-w-0 px-3 py-1.5 rounded-lg border text-left transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
        active === name && !readOnly ? 'border-slate-800 ring-1 ring-slate-800 bg-white' : 'border-slate-200 bg-white hover:bg-slate-50'
      }`}
    >
      <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
      <span className="block text-xs font-semibold text-slate-700">{value}</span>
    </button>
  );

  return (
    <div id="recurrence-range-calendar" className="space-y-2 font-sans select-none">
      <div className="flex gap-2">
        {field('start', 'Início', toDisplay(start))}
        {field('end', 'Fim', end ? toDisplay(end) : 'Sem fim')}
      </div>

      <div className="w-64 mt-5 mx-auto border border-slate-200/80 rounded-2xl p-3.5 bg-white">
        <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
          <button
            type="button"
            title="Mês anterior"
            onClick={() => moveMonth(-1)}
            className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            {MONTHS[month]} {year}
          </span>
          <button
            type="button"
            title="Próximo mês"
            onClick={() => moveMonth(1)}
            className="p-1 hover:bg-slate-100 rounded-lg text-slate-600 transition cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center mb-1">
          {DAYS_OF_WEEK.map((d) => (
            <span key={d} className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: firstDayIndex }, (_, i) => (
            <span key={`blank-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
            const isStart = date === start;
            const isEnd = date === end;
            const isBound = isStart || isEnd;
            const isInRange = !!end && date >= start && date <= end;
            const status = dayStatus(date);
            const selectable = !readOnly && isSelectable(date);
            return (
              <button
                key={date}
                type="button"
                title={`${toDisplay(date)}${isStart ? ' - Início' : ''}${isEnd ? ' - Fim' : ''}${status ? ` - ${STATUS[status].label}` : ''}`}
                disabled={!selectable}
                onClick={() => selectDay(date)}
                className={`group h-9 w-full min-w-0 text-xs font-semibold flex items-center justify-center transition ${
                  selectable ? 'cursor-pointer' : 'cursor-not-allowed'
                } ${isInRange ? 'bg-indigo-100' : ''} ${isStart ? 'rounded-l-lg' : ''} ${isEnd ? 'rounded-r-lg' : ''}`}
              >
                {/* The band behind is the range, the ring its start and end, and the fill the day's status */}
                <span
                  className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition ${
                    isBound ? 'ring-2 ring-indigo-500' : ''
                  } ${status ? STATUS[status].className : isBound ? 'bg-white text-indigo-700 font-extrabold' : selectable ? 'text-slate-700 group-hover:bg-slate-200' : 'text-slate-400 font-normal'} ${
                    selectable || isBound ? '' : 'opacity-50'
                  }`}
                >
                  <span className="text-[11px] leading-none">{i + 1}</span>
                  {todayStr === date && <TodayTag isSelected={status === 'scheduled' || status === 'additional'} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <RecurrenceLegend />

      {end && !readOnly && (
        <button
          id="btn-clear-range-end"
          type="button"
          onClick={() => onChange(start, '')}
          className="block mx-auto text-[11px] text-slate-500 hover:text-slate-800 underline font-medium cursor-pointer"
        >
          Remover data de fim
        </button>
      )}
    </div>
  );
}
