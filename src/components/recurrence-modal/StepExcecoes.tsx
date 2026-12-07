import React from 'react';
import { CalendarOff, CalendarRange, ChevronUp, ChevronDown } from 'lucide-react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import InlineCalendar from './InlineCalendar';
import ItemSubstituicao from './ItemSubstituicao';

const StepExcecoes: React.FC = () => {
  const {
    isExclusaoOpen,
    setIsExclusaoOpen,
    isEdicaoOpen,
    setIsEdicaoOpen,
    exclusaoYear,
    setExclusaoYear,
    exclusaoMonth,
    setExclusaoMonth,
    substituicaoYear,
    setSubstituicaoYear,
    substituicaoMonth,
    setSubstituicaoMonth,
    readOnly,
  } = useRecurrenceModal();
  const {
    localExceptions,
    setLocalExceptions,
    localSubstitutions,
    setLocalSubstitutions,
    toggleDateInExceptions,
    toggleSubstitutionOriginalDate,
  } = useRecurrence();
  return (
    <div id="step-excecoes-container" className={`space-y-4 animate-in fade-in duration-200 transition-all duration-300 ${
      isExclusaoOpen || isEdicaoOpen ? 'pb-32' : ''
    }`}>
      {/* EXCLUSÃO (CANCELAMENTO) */}
      <div id="exclusao-section" className="border-b border-slate-200/60 pb-4">
        <button
          id="btn-toggle-exclusao"
          type="button"
          onClick={() => setIsExclusaoOpen(!isExclusaoOpen)}
          className="w-full flex items-center justify-between py-2 hover:opacity-80 transition text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <CalendarOff size={16} className="text-slate-500 shrink-0" />
            <span className="text-xs font-bold text-slate-800 font-sans">
              Exclusão (Cancelar Ocorrências)
            </span>
          </div>
          {isExclusaoOpen ? (
            <ChevronUp size={16} className="text-slate-500" />
          ) : (
            <ChevronDown size={16} className="text-slate-500" />
          )}
        </button>
        {isExclusaoOpen && (
          <div id="exclusao-content" className="pt-2 space-y-3 bg-white animate-in slide-in-from-top-1 duration-200">
            <p className="text-[11px] text-slate-500 font-sans leading-relaxed">
              Clique nas datas de atendimento destacadas em preto abaixo para <strong>cancelar</strong> ocorrências específicas (remover da repetição).
            </p>
            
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
                onDayClick={toggleDateInExceptions}
              />

              {/* Legenda de Exclusão */}
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium font-sans mt-2 mb-1">
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-900" />
                  <span className="text-slate-500">Agendado</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full border border-rose-300 bg-rose-50" />
                  <span className="text-slate-500">Cancelado</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full bg-orange-50 border border-orange-300" />
                  <span className="text-slate-500">Substituído</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full bg-slate-800 border border-orange-500 opacity-50" />
                  <span className="text-slate-500">Substituto</span>
                </div>
              </div>
            </div>

            {localExceptions.length > 0 ? (
              <div id="exclusao-badges-container" className="flex flex-wrap gap-1.5 p-2 bg-white rounded-lg border border-slate-200/60">
                {localExceptions.map((exDate) => {
                  const parts = exDate.split('-');
                  const formatted = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : exDate;
                  return (
                    <span
                      id={`ex-badge-${exDate}`}
                      key={exDate}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-100 text-[11px] font-bold text-rose-700 font-sans"
                    >
                      {formatted}
                      {!readOnly && (
                        <button
                          id={`remove-ex-badge-${exDate}`}
                          type="button"
                          onClick={() => {
                            setLocalExceptions((prev) => prev.filter((d) => d !== exDate));
                          }}
                          className="text-rose-450 hover:text-rose-700 font-bold ml-1 focus:outline-none cursor-pointer"
                          title="Remover exceção"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            ) : (
              <div id="no-exclusions-msg" className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400 font-medium font-sans">
                Nenhum dia cancelado para esta série.
              </div>
            )}
          </div>
        )}
      </div>

      {/* EDIÇÃO DE DATA (SUBSTITUIÇÃO) */}
      <div id="substituicao-section" className="border-b border-slate-200/60 pb-4">
        <button
          id="btn-toggle-substituicao"
          type="button"
          onClick={() => setIsEdicaoOpen(!isEdicaoOpen)}
          className="w-full flex items-center justify-between py-2 hover:opacity-80 transition text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <CalendarRange size={16} className="text-slate-500 shrink-0" />
            <span className="text-xs font-bold text-slate-800 font-sans">
              Edição de Data (Substituição)
            </span>
          </div>
          {isEdicaoOpen ? (
            <ChevronUp size={16} className="text-slate-500" />
          ) : (
            <ChevronDown size={16} className="text-slate-500" />
          )}
        </button>
        {isEdicaoOpen && (
          <div id="substituicao-content" className="pt-2 space-y-3 bg-white animate-in slide-in-from-top-1 duration-200">
            <p className="text-[11px] text-slate-500 font-sans leading-relaxed">
              Substitua isoladamente a data de uma ocorrência específica por uma outra data de atendimento (adiamento ou reagendamento).
            </p>

            {!readOnly && (
              <div id="substituicao-calendar-container" className="space-y-3">
                <div id="substituicao-calendar-wrapper" className="w-64 mx-auto">
                  <InlineCalendar
                    year={substituicaoYear}
                    month={substituicaoMonth}
                    onMonthChange={(updater) => {
                      setSubstituicaoMonth((prev) => {
                        const next = updater(prev);
                        if (prev === 0 && next === 11) {
                          setSubstituicaoYear((y) => y - 1);
                        } else if (prev === 11 && next === 0) {
                          setSubstituicaoYear((y) => y + 1);
                        }
                        return next;
                      });
                    }}
                    mode="substitution"
                    onDayClick={toggleSubstitutionOriginalDate}
                  />

                  {/* Legenda de Substituição */}
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium font-sans mt-2">
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-900" />
                      <span className="text-slate-500">Agendado</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-orange-50 border border-orange-300" />
                      <span className="text-slate-500">Substituído</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-slate-800 border border-orange-500" />
                      <span className="text-slate-500">Substituto</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {localSubstitutions.length > 0 ? (
              <div id="substituicao-items-list" className="space-y-2 p-2.5 bg-white rounded-lg border border-slate-200/60">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Datas Selecionadas para Substituição:
                </p>
                {localSubstitutions.map((sub) => (
                  <ItemSubstituicao
                    key={sub.id}
                    sub={sub}
                    onNewDateChange={(updatedNewDate) => {
                      setLocalSubstitutions((prev) =>
                        prev.map((s) => (s.id === sub.id ? { ...s, newDate: updatedNewDate } : s))
                      );
                    }}
                    onRemove={() => {
                      setLocalSubstitutions((prev) => prev.filter((s) => s.id !== sub.id));
                    }}
                  />
                ))}
              </div>
            ) : (
              <div id="no-substitutions-msg" className="p-3 bg-white border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400 font-medium font-sans">
                Nenhuma edição de data isolada cadastrada.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StepExcecoes;
