import React from 'react';
import { Check, Calendar } from 'lucide-react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import InlineCalendar from './InlineCalendar';
import TaskSummary from '../TaskSummary';

const StepConfirmar: React.FC = () => {
  const {
    clients,
    teams,
    previewYear,
    setPreviewYear,
    previewMonth,
    setPreviewMonth,
  } = useRecurrenceModal();
  const {
    clientId,
    teamId,
    startHour,
    duration,
    isRecurrent,
    recurrenceType,
    recurrenceWeekdays,
    limiteDate,
    localExceptions,
    localSubstitutions,
  } = useRecurrence();

  return (
    <div id="step-confirmar-container" className="space-y-4 animate-in fade-in duration-200">
      {/* Resumo da configuração */}
      <div id="summary-section" className="space-y-4 border-b border-slate-100 pb-4 mb-2">
        <div className="flex items-center gap-2">
          <Check size={16} className="text-slate-500 shrink-0" />
          <span className="text-xs font-extrabold text-slate-800 uppercase tracking-widest font-sans">
            Resumo do Agendamento
          </span>
        </div>
        <TaskSummary
          clients={clients}
          teams={teams}
          clientId={clientId}
          teamId={teamId}
          startHour={startHour}
          duration={duration}
          isRecurrent={isRecurrent}
          recurrenceType={recurrenceType}
          recurrenceWeekdays={recurrenceWeekdays}
          limiteDate={limiteDate}
          localExceptions={localExceptions}
          localSubstitutions={localSubstitutions}
        />
      </div>

      <div id="preview-calendar-header" className="flex items-center gap-2">
        <Calendar size={16} className="text-slate-500 shrink-0" />
        <span className="text-xs font-extrabold text-slate-800 uppercase tracking-widest font-sans">
          Calendário
        </span>
      </div>
      
      {/* Embedded Mini Static Calendar */}
      <div id="preview-calendar-wrapper" className="w-64 mx-auto">
        <InlineCalendar
          year={previewYear}
          month={previewMonth}
          onMonthChange={(updater) => {
            setPreviewMonth((prev) => {
              const next = updater(prev);
              if (prev === 0 && next === 11) {
                setPreviewYear((y) => y - 1);
              } else if (prev === 11 && next === 0) {
                setPreviewYear((y) => y + 1);
              }
              return next;
            });
          }}
          mode="preview"
        />
      </div>

      {/* Caption / Legend */}
      {isRecurrent && (
        <div id="preview-calendar-legend" className="mt-4 flex flex-wrap gap-2 justify-center text-[10px] font-bold font-sans">
          <div className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-800 border border-slate-900" />
            <span className="text-slate-500">Agendado</span>
          </div>
          {localExceptions.length > 0 && (
            <div className="flex items-center gap-1">
              <div className="w-2.5 h-2.5 rounded-full border border-orange-300 bg-transparent" />
              <span className="text-slate-500">Cancelado</span>
            </div>
          )}
          {localSubstitutions.length > 0 && (
            <>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded-full bg-orange-50 border border-orange-300" />
                <span className="text-slate-500">Substituído</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-800 border border-orange-500" />
                <span className="text-slate-500">Substituto</span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default StepConfirmar;
