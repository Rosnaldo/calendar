import type { ReactNode } from 'react';
import { X, Calendar, CalendarDays, Clock, Layers, Repeat, User, type LucideIcon } from 'lucide-react';
import { TaskChoiceAction, Weekday } from '../types';
import { describeRecurrence, formatFriendlyDate, formatHour } from '../utils';

export type TaskChoice = 'single' | 'recurrent';

interface TaskChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** What opened the modal: sets the title and which value is highlighted as changed. */
  actionType: TaskChoiceAction;
  /** Highlights the team; by default, when the card was moved. */
  teamChanged?: boolean;
  /** Highlights the time interval; by default, when the card was resized. */
  timeChanged?: boolean;
  onSelectChoice: (choice: TaskChoice) => void;
  teamName?: string;
  startHour?: number;
  duration?: number;
  date?: string;
  /** The fields below describe the edited card and are not shown on Create. */
  clientName?: string;
  isRecurrent?: boolean;
  recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
  recurrenceWeekdays?: Weekday[];
  /** The recurrence's service date (a monthly recurrence repeats on its weekdays' Nth occurrence). */
  recurrenceDate?: string;
}

/** Same colors as the calendar legend's "Tarefa Única" and "Semanal". */
const CHOICES: { choice: TaskChoice; label: string; Icon: LucideIcon; className: string }[] = [
  { choice: 'single', label: 'Única', Icon: Calendar, className: 'bg-sky-500 hover:bg-sky-600' },
  { choice: 'recurrent', label: 'Recorrente', Icon: Repeat, className: 'bg-emerald-500 hover:bg-emerald-600' },
];

function Info({ Icon, label, wide, changed, children }: { Icon: LucideIcon; label: string; wide?: boolean; changed?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
        <Icon size={12} /> {label}
      </div>
      <div className={`text-xs font-bold font-sans break-words [word-break:break-word] ${changed ? 'text-emerald-600' : 'text-slate-800'}`}>
        {children}{changed && ' (alterado)'}
      </div>
    </div>
  );
}

/** Asks whether to create/edit a single task or a recurrence. */
export default function TaskChoiceModal({
  isOpen,
  onClose,
  actionType,
  teamChanged = actionType === TaskChoiceAction.Move,
  timeChanged = actionType === TaskChoiceAction.Resize,
  onSelectChoice,
  teamName,
  startHour,
  duration,
  date,
  clientName,
  isRecurrent,
  recurrenceType,
  recurrenceWeekdays,
  recurrenceDate,
}: TaskChoiceModalProps) {
  if (!isOpen) return null;

  const isEdit = actionType !== TaskChoiceAction.Create;
  const start = startHour !== undefined ? formatHour(startHour) : '--:--';
  const time = startHour !== undefined && duration
    ? `${start} - ${formatHour(startHour + duration)} (${duration}h)`
    : start;

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border-2 border-indigo-500/20 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all">
        {/* Header */}
        <div className="px-6 py-4 border-b bg-slate-50 border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">{isEdit ? 'Edição' : 'Criação'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="grid grid-cols-2 gap-y-4 gap-x-6">
            {isEdit && <Info Icon={User} label="Cliente" wide>{clientName || 'Nenhum'}</Info>}
            <Info Icon={Layers} label="Equipe" wide changed={teamChanged}>{teamName || 'Sem Equipe'}</Info>
            <Info Icon={CalendarDays} label="Data">{date ? formatFriendlyDate(date) : '--'}</Info>
            <Info Icon={Clock} label="Horário" changed={timeChanged}>{time}</Info>
            {isEdit && (
              <Info Icon={Repeat} label="Frequência" wide>
                {isRecurrent
                  ? `Recorrente (${describeRecurrence(recurrenceType, recurrenceWeekdays, recurrenceDate)})`
                  : 'Atendimento Único'}
              </Info>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 hover:bg-slate-100/80 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer bg-white"
          >
            Cancelar
          </button>
          <div className="flex items-center gap-3">
            {CHOICES.map(({ choice, label, Icon, className }) => (
              <button
                key={choice}
                type="button"
                onClick={() => onSelectChoice(choice)}
                className={`flex flex-col items-center justify-center gap-2 min-w-28 px-4 py-3 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm ${className}`}
              >
                <Icon size={22} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
