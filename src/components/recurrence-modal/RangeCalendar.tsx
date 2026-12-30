import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import TodayTag from '../TodayTag';

interface RangeCalendarProps {
  /** YYYY-MM-DD */
  start: string;
  /** YYYY-MM-DD, or '' with no end. */
  end: string;
  onChange: (start: string, end: string) => void;
  isStartSelectable: (date: string) => boolean;
  todayStr?: string;
  readOnly?: boolean;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const DAYS_OF_WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const toDisplay = (date: string) => date.split('-').reverse().join('/');

/**
 * Picks a range of days: a click sets the active end of it (start, then end). The end is
 * optional; without one the range goes on.
 */
export default function RangeCalendar({ start, end, onChange, isStartSelectable, todayStr, readOnly = false }: RangeCalendarProps) {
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

      <div className="w-64 mx-auto border border-slate-200/80 rounded-2xl p-3.5 bg-white">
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
            const isInside = date > start && !!end && date < end;
            const selectable = !readOnly && isSelectable(date);
            const style = isBound
              ? `bg-slate-800 text-white font-extrabold ${isStart && end && !isEnd ? 'rounded-l-lg' : isEnd && !isStart ? 'rounded-r-lg' : 'rounded-lg'}`
              : isInside
                ? 'bg-slate-200 text-slate-800'
                : selectable
                  ? 'text-slate-700 rounded-lg hover:bg-slate-100'
                  : 'text-slate-300 opacity-60 font-normal';
            return (
              <button
                key={date}
                type="button"
                title={`${toDisplay(date)}${isStart ? ' - Início' : ''}${isEnd ? ' - Fim' : ''}`}
                disabled={!selectable}
                onClick={() => selectDay(date)}
                className={`h-9 w-full min-w-0 text-xs font-semibold flex flex-col items-center justify-center transition ${
                  selectable ? 'cursor-pointer' : 'cursor-not-allowed'
                } ${style}`}
              >
                <span className="text-[11px] leading-none">{i + 1}</span>
                {todayStr === date && <TodayTag isSelected={isBound} />}
              </button>
            );
          })}
        </div>
      </div>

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
