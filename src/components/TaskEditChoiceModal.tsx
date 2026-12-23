import { X, Calendar, RefreshCw, User, Layers, Clock } from 'lucide-react';
import { Weekday } from '../types';
import { formatHour } from '../utils';

interface TaskEditChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionType: 'click' | 'drag' | 'resize';
  onSelectChoice: (choice: 'single' | 'recurrent') => void;
  clientName?: string;
  teamName?: string;
  startHour?: number;
  duration?: number;
  isRecurrent?: boolean;
  recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
  recurrenceWeekdays?: Weekday[];
}

export default function TaskEditChoiceModal({
  isOpen,
  onClose,
  actionType,
  onSelectChoice,
  clientName,
  teamName,
  startHour,
  duration,
  isRecurrent,
  recurrenceType,
  recurrenceWeekdays,
}: TaskEditChoiceModalProps) {
  if (!isOpen) return null;

  const actionText = 
    actionType === 'drag' 
      ? 'reagendar' 
      : actionType === 'resize' 
      ? 'redimensionar' 
      : 'editar';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border-2 border-indigo-500/20 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b bg-slate-50 border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">
              Como deseja {actionText}?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col gap-6">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-y-4 gap-x-6">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <User size={12} className="text-slate-400" /> CLIENTE
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans break-words [word-break:break-word]">
                {clientName || 'Nenhum'}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <Layers size={12} className="text-slate-400" /> EQUIPE
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans">
                {teamName || 'Sem Equipe'}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <Clock size={12} className="text-slate-400" /> INÍCIO
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans">
                {startHour !== undefined ? formatHour(startHour) : '--:--'}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <Clock size={12} className="text-slate-400" /> DURAÇÃO
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans">
                {duration !== undefined ? `${duration}h (até ${formatHour((startHour || 0) + duration)})` : '--'}
              </div>
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <RefreshCw size={11} className="text-slate-400" /> FREQUÊNCIA
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans">
                {isRecurrent 
                  ? `Recorrente (${recurrenceType === 'semanal' ? `Semanal aos ${recurrenceWeekdays?.map(d => {
                      if (d === Weekday.Sunday) return 'Domingos';
                      if (d === Weekday.Monday) return 'Segundas';
                      if (d === Weekday.Tuesday) return 'Terças';
                      if (d === Weekday.Wednesday) return 'Quartas';
                      if (d === Weekday.Thursday) return 'Quintas';
                      if (d === Weekday.Friday) return 'Sextas';
                      if (d === Weekday.Saturday) return 'Sábados';
                      return d;
                    }).join(', ')}` : recurrenceType === 'quinzenal' ? 'Quinzenal' : 'Mensal'})` 
                  : 'Atendimento Único'}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 hover:bg-slate-100/80 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer bg-white"
          >
            Cancelar
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectChoice('recurrent')}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 opacity-80 hover:opacity-100 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <RefreshCw size={13} className="text-slate-300" />
              Aplicar sobre a regra
            </button>
            <button
              type="button"
              onClick={() => onSelectChoice('single')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Calendar size={14} className="text-blue-100" />
              Aplicar sobre a tarefa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
