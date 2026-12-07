import React from 'react';
import { Calendar, AlertCircle, Repeat } from 'lucide-react';
import { Weekday } from '../../types';
import DatePicker from '../DatePicker';
import { useApp } from '../../context/AppContext';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import { formatFriendlyDate } from '../../utils';

const StepDataRecorrencia: React.FC = () => {
  const { TODAY_DATE } = useApp();
  const [isLimiteCalendarOpen, setIsLimiteCalendarOpen] = React.useState(false);
  const {
    readOnly,
    setErrorMsg,
    setIsCalendarOpen,
  } = useRecurrenceModal();
  const {
    date,
    setDate,
    recurrenceType,
    setRecurrenceType,
    recurrenceWeekdays,
    setRecurrenceWeekdays,
    limiteDate,
    setLimiteDate,
    serviceDateWeekday,
    WEEKDAY_ORDER,
    localExceptions,
    localSubstitutions,
  } = useRecurrence();

  const hasExceptions = (localExceptions?.length ?? 0) > 0 || (localSubstitutions?.length ?? 0) > 0;

  return (
    <div id="step-data-recorrencia-container" className="space-y-4 animate-in fade-in duration-200">
      {/* Date Picker (Top of Step 2) */}
      <div id="service-date-field">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
          <Calendar size={12} /> Data do Serviço *
        </label>
        <DatePicker
          fullWidth
          value={date}
          disabled={readOnly}
          isDateSelectable={(dateStr) => dateStr >= TODAY_DATE}
          onChange={(val) => {
            if (hasExceptions) {
              setErrorMsg('Não é possível alterar a data do serviço porque existem exceções (cancelamentos ou substituições) configuradas. Remova-as para alterar.');
              return;
            }
            setDate(val);
            setErrorMsg(null);
          }}
          onOpenStateChange={setIsCalendarOpen}
        />
      </div>

      {/* Configuração de Recorrência (Não colapsável) */}
      <div id="recurrence-config-container" className="pt-2 space-y-4 bg-white">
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
                    if (hasExceptions) {
                      setErrorMsg('Não é possível alterar a frequência porque existem exceções (cancelamentos ou substituições) configuradas. Remova-as para alterar.');
                      return;
                    }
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

          {/* Weekday selector for weekly recurrence */}
          {recurrenceType === 'semanal' && (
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
                  const isServiceWeekday = recurrenceType === 'semanal' && day.value === serviceDateWeekday;
                  return (
                    <button
                      id={`weekday-btn-${day.value}`}
                      key={day.value}
                      type="button"
                      title={isServiceWeekday ? `${day.title} (Dia do serviço principal - Obrigatório)` : day.title}
                      onClick={readOnly ? undefined : () => {
                        if (hasExceptions && recurrenceType !== 'semanal') {
                          setErrorMsg('Não é possível alterar os dias da semana da recorrência porque existem exceções (cancelamentos ou substituições) configuradas. Remova-as para alterar.');
                          return;
                        }
                        if (isServiceWeekday) {
                          setErrorMsg('O dia de semana correspondente à data de serviço principal é obrigatório e não pode ser desmarcado.');
                          return;
                        }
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
          )}
          
          {/* Info Text feedback */}
          <div id="recurrence-info-box" className="text-[10px] text-slate-500 leading-relaxed flex items-start gap-1 p-2 bg-slate-50 rounded-lg border border-slate-200/60">
            <AlertCircle size={12} className="shrink-0 text-slate-500 mt-0.5" />
            <span>
              {recurrenceType === 'semanal' && `Repete semanalmente nos dias marcados, iniciando a partir de ${date || 'data selecionada'}.`}
              {recurrenceType === 'quinzenal' && `Repete a cada 14 dias (duas semanas) do dia original (${date || 'data selecionada'}).`}
              {recurrenceType === 'mensal' && `Repete mensalmente no mesmo dia do mês (${date ? date.split('-')[2] : 'selecionado'}).`}
            </span>
          </div>

          {/* Sessão Data Limite (não obrigatório) */}
          <div 
            id="recurrence-limite-date-container" 
            className={`pt-3 border-t border-slate-100 space-y-1.5 transition-all duration-200 ${
              isLimiteCalendarOpen ? 'pb-80 mb-12' : 'pb-2'
            }`}
          >
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                <Calendar size={12} /> Data Limite (Opcional)
              </label>
              {limiteDate && !readOnly && (
                <button
                  type="button"
                  id="btn-clear-limite-date"
                  onClick={() => {
                    setLimiteDate('');
                    setErrorMsg(null);
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-800 underline font-medium cursor-pointer"
                >
                  Remover data limite
                </button>
              )}
            </div>
            <DatePicker
              fullWidth
              value={limiteDate}
              disabled={readOnly}
              isDateSelectable={(dateStr) => !date || dateStr >= date}
              onChange={(val) => {
                if (date && val && val < date) {
                  setErrorMsg('A data limite não pode ser anterior à data do serviço.');
                  return;
                }
                setLimiteDate(val);
                setErrorMsg(null);
              }}
              onOpenStateChange={(isOpen) => {
                setIsLimiteCalendarOpen(isOpen);
                setIsCalendarOpen(isOpen);
              }}
            />
            <p className="text-[10px] text-slate-500 font-medium">
              {limiteDate
                ? `A recorrência será aplicada somente até ${formatFriendlyDate(limiteDate)}.`
                : 'Opcional: Se preenchida, esta data limita até quando a recorrência será aplicada.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StepDataRecorrencia;
