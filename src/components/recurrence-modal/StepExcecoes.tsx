import React from 'react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import InlineCalendar from './InlineCalendar';

const StepExcecoes: React.FC = () => {
  const {
    exclusaoYear,
    setExclusaoYear,
    exclusaoMonth,
    setExclusaoMonth,
  } = useRecurrenceModal();
  const { toggleExceptionDay } = useRecurrence();
  return (
    <div id="step-excecoes-container" className="space-y-4 animate-in fade-in duration-200 pb-32">
      {/* EXCLUSÃO (CANCELAMENTO): substitutions are made only from "edit this occurrence" on the calendar */}
      <div id="exclusao-section" className="pt-4 pb-4">
        {/* Embedded Interactive Exclusion Calendar */}
        <div id="exclusao-calendar-wrapper" className="w-64 mx-auto">
          <InlineCalendar
            year={exclusaoYear}
            month={exclusaoMonth}
            onMonthChange={(updater) => {
              setExclusaoMonth((prev) => {
                const next = updater(prev);
                if (prev === 0 && next === 11) {
                  setExclusaoYear((y) => y - 1);
                } else if (prev === 11 && next === 0) {
                  setExclusaoYear((y) => y + 1);
                }
                return next;
              });
            }}
            mode="exclusion"
            onDayClick={toggleExceptionDay}
          />

          {/* Legenda de Exclusão */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium font-sans mt-2 mb-1">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-900" />
              <span className="text-slate-500">Agendado</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-rose-500 border border-rose-600" />
              <span className="text-slate-500">Cancelado</span>
            </div>
            <div id="legend-addition" className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-sky-500 border border-sky-600" />
              <span className="text-slate-500">Adicional</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StepExcecoes;
