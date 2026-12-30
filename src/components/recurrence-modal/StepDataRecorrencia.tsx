import React from 'react';
import { Calendar, Repeat } from 'lucide-react';
import { Weekday } from '../../types';
import RangeCalendar from './RangeCalendar';
import { useApp } from '../../context/AppContext';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';

const StepDataRecorrencia: React.FC = () => {
  const { TODAY_DATE } = useApp();
  const {
    task,
    readOnly,
    setErrorMsg,
  } = useRecurrenceModal();
  const {
    recurrenceType,
    setRecurrenceType,
    recurrenceWeekdays,
    setRecurrenceWeekdays,
    startFrom,
    endAt,
    setRange,
    isStartAllowed,
    dayStatus,
    WEEKDAY_ORDER,
  } = useRecurrence();
  // The recurrence can change freely, whatever exceptions it has: they are kept on save.

  return (
    <div id="step-data-recorrencia-container" className="space-y-4 animate-in fade-in duration-200">
      {/* Configuração de Recorrência (Não colapsável) */}
      <div id="recurrence-config-container" className="space-y-4 bg-white">
        <div className="space-y-4">
          {/* Recurrence Type Selection */}
          <div id="recurrence-frequency-field">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
              <Repeat size={12} /> Frequência
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['semanal', 'quinzenal', 'mensal'] as const).map((type) => (
                <button
                   id={`frequency-btn-${type}`}
                  key={type}
                  type="button"
                  onClick={readOnly ? undefined : () => {
                    setRecurrenceType(type);
                    setErrorMsg(null);
                  }}
                  disabled={readOnly}
                  className={`py-1.5 px-1 rounded-lg text-xs font-semibold border text-center transition capitalize cursor-pointer ${
                    recurrenceType === type
                      ? 'bg-slate-800 border-slate-800 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Weekday selector */}
          <div id="recurrence-weekdays-selector" className="animate-in fade-in zoom-in-95 duration-150">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
              <Calendar size={12} /> Dias da semana *
            </label>
            <div className="flex justify-between gap-1">
              {[
                { label: 'Dom', value: Weekday.Sunday, title: 'Domingo' },
                { label: 'Seg', value: Weekday.Monday, title: 'Segunda-feira' },
                { label: 'Ter', value: Weekday.Tuesday, title: 'Terça-feira' },
                { label: 'Qua', value: Weekday.Wednesday, title: 'Quarta-feira' },
                { label: 'Qui', value: Weekday.Thursday, title: 'Quinta-feira' },
                { label: 'Sex', value: Weekday.Friday, title: 'Sexta-feira' },
                { label: 'Sáb', value: Weekday.Saturday, title: 'Sábado' },
              ].map((day) => {
                const isSelected = recurrenceWeekdays.includes(day.value);
                return (
                  <button
                    id={`weekday-btn-${day.value}`}
                    key={day.value}
                    type="button"
                    title={day.title}
                    onClick={readOnly ? undefined : () => {
                      setRecurrenceWeekdays((prev) => {
                        const next = prev.includes(day.value)
                          ? prev.filter((d) => d !== day.value)
                          : [...prev, day.value];
                        return next.sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b));
                      });
                      setErrorMsg(null);
                    }}
                    disabled={readOnly}
                    className={`flex-1 py-1 rounded text-[10px] font-bold border transition flex items-center justify-center cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800 border-slate-800 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100 font-medium disabled:bg-slate-100 disabled:text-slate-450'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
          
          {/* The days the rule applies */}
          <div id="recurrence-range-field">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
              <Calendar size={12} /> Período da recorrência
            </label>
            <RangeCalendar
              key={task?.id ?? 'new'}
              start={startFrom}
              end={endAt}
              onChange={(start, end) => {
                setRange(start, end);
                setErrorMsg(null);
              }}
              isStartSelectable={isStartAllowed}
              dayStatus={dayStatus}
              todayStr={TODAY_DATE}
              readOnly={readOnly}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default StepDataRecorrencia;
