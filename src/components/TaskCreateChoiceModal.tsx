import { X, Calendar, Repeat, Layers, Clock, CalendarDays, Plus } from 'lucide-react';
import { formatHour, formatFriendlyDate } from '../utils';

interface TaskCreateChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName?: string;
  startHour?: number;
  duration?: number;
  date?: string;
  onSelectChoice: (choice: 'single' | 'recurrent') => void;
}

export default function TaskCreateChoiceModal({
  isOpen,
  onClose,
  teamName,
  startHour,
  duration,
  date,
  onSelectChoice,
}: TaskCreateChoiceModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border-2 border-indigo-500/20 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b bg-slate-50 border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Plus size={18} className="stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">
                O que deseja criar?
              </h2>
              <p className="text-[11px] text-slate-500 font-sans mt-0.5">
                Escolha o formato de agendamento para este horário
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition cursor-pointer"
            id="btn-close-create-choice-modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col gap-5">
          {/* Metadata Bar */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1 font-sans">
                <Layers size={11} className="text-slate-400" /> EQUIPE
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans truncate">
                {teamName || 'Sem Equipe'}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1 font-sans">
                <Clock size={11} className="text-slate-400" /> {duration ? 'HORÁRIO' : 'INÍCIO'}
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans">
                {startHour !== undefined ? formatHour(startHour) : '--:--'}
                {startHour !== undefined && duration ? ` - ${formatHour(startHour + duration)}` : ''}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1 font-sans">
                <CalendarDays size={11} className="text-slate-400" /> DATA
              </label>
              <div className="text-xs font-bold text-slate-800 font-sans truncate">
                {date ? formatFriendlyDate(date) : '--'}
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
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Repeat size={13} className="text-slate-300" />
              Regra de Recorrência
            </button>
            <button
              type="button"
              onClick={() => onSelectChoice('single')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Calendar size={14} className="text-blue-100" />
              Tarefa Única
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
