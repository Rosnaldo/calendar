import { User, Layers, Clock, Repeat, Users, MapPin, Phone } from 'lucide-react';
import { Client, Team, Weekday, RecurrentTask, Task, Employee, AnyTask } from '../types';
import { formatHour } from '../utils';
import { clientOfTask } from '../lib/clientSnapshot';

interface TaskSummaryProps {
  clients: Client[];
  teams: Team[];
  task?: Task | RecurrentTask | null;
  employees?: Employee[];
  // Individual fields if task is not passed:
  clientId?: string;
  teamId?: string | null;
  startHour?: number;
  duration?: number;
  isRecurrent?: boolean;
  recurrenceType?: 'semanal' | 'quinzenal' | 'mensal';
  recurrenceWeekdays?: Weekday[];
  limiteDate?: string;
  localExceptions?: string[];
  localSubstitutions?: any[];
  title?: string;
  showTitle?: boolean;
  tasks?: AnyTask[];
  /** Show the client's address and phone below the name. */
  showClientContact?: boolean;
}

export default function TaskSummary({
  clients,
  teams,
  task,
  employees: propEmployees,
  clientId: propClientId,
  teamId: propTeamId,
  startHour: propStartHour,
  duration: propDuration,
  isRecurrent: propIsRecurrent,
  recurrenceType: propRecurrenceType,
  recurrenceWeekdays: propRecurrenceWeekdays,
  limiteDate: propLimiteDate,
  localExceptions: propLocalExceptions,
  localSubstitutions: propLocalSubstitutions,
  title,
  showTitle = false,
  tasks,
  showClientContact = false,
}: TaskSummaryProps) {
  // Extract values, preferring props over task
  const hasTask = !!task;

  // Resolve the parent recurrent task if we have tasks and a recurrentTaskId
  const parentTask = (tasks && task?.recurrentTaskId)
    ? (tasks.find(t => t.id === task.recurrentTaskId) as RecurrentTask)
    : null;

  const resolvedRecurrentTask = parentTask || (task && (task as RecurrentTask).isRecurrent ? (task as RecurrentTask) : null);

  const isRec = propIsRecurrent !== undefined 
    ? propIsRecurrent 
    : (hasTask ? (!!resolvedRecurrentTask || !!task?.recurrentTaskId) : false);

  const cId = propClientId !== undefined ? propClientId : (hasTask ? task?.clientId : 'none');
  const tId = propTeamId !== undefined ? propTeamId : (hasTask ? task?.teamId : null);
  const sHour = propStartHour !== undefined ? propStartHour : (hasTask ? task?.startHour : 8.0);
  const dur = propDuration !== undefined ? propDuration : (hasTask ? task?.duration : 1.0);

  const resolvedEmployees = propEmployees !== undefined
    ? propEmployees
    : (task && !(task as any).isRecurrent
        ? (task as Task).employees || []
        : []);

  const recType = propRecurrenceType !== undefined 
    ? propRecurrenceType 
    : (resolvedRecurrentTask?.recurrenceType || (task as any)?.recurrenceType);

  const rawWeekdays = propRecurrenceWeekdays !== undefined 
    ? propRecurrenceWeekdays 
    : (resolvedRecurrentTask?.recurrenceWeekdays || (task as any)?.recurrenceWeekdays || []);

  const limDate = propLimiteDate !== undefined
    ? propLimiteDate
    : (resolvedRecurrentTask?.limiteDate || resolvedRecurrentTask?.validUntil || (task as any)?.limiteDate || (task as any)?.validUntil);

  const recWeekdays = Array.isArray(rawWeekdays) ? rawWeekdays : [];
  
  // Resolve cancellations and substitutions
  const exclusions = propLocalExceptions !== undefined 
    ? propLocalExceptions 
    : (resolvedRecurrentTask?.exceptions?.exclusions?.map((exc: any) => exc.date) || (task as any)?.exceptions?.exclusions?.map((exc: any) => exc.date) || []);

  const substitutions = propLocalSubstitutions !== undefined 
    ? propLocalSubstitutions 
    : (resolvedRecurrentTask?.exceptions?.substitutions || (task as any)?.exceptions?.substitutions || []);

  // A history task carries its own copy of the client.
  const client = propClientId === undefined ? clientOfTask(task, clients) : clients.find(c => c.id === cId);
  const clientName = client?.name || 'Nenhum';
  const clientAddress = client?.address
    ? `${client.address}${client.addressComplement ? ` - ${client.addressComplement}` : ''}`
    : '';
  const teamName = teams.find(t => t.id === tId)?.name || 'Sem Equipe (Não Atribuído)';

  const WEEKDAY_ORDER = [
    Weekday.Sunday,
    Weekday.Monday,
    Weekday.Tuesday,
    Weekday.Wednesday,
    Weekday.Thursday,
    Weekday.Friday,
    Weekday.Saturday
  ];

  const sortedWeekdays = [...recWeekdays].sort((a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b));

  return (
    <div className="space-y-3 font-sans text-left">
      {showTitle && (
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2 mb-2">
          <span className="text-xs font-extrabold text-slate-800 uppercase tracking-widest">
            {title || 'Resumo do Agendamento'}
          </span>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
        <div id="summary-client">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <User size={11} className="text-slate-400 shrink-0" /> Cliente
          </label>
          <div className="text-xs text-slate-800 font-semibold font-sans break-words [word-break:break-word]">
            {clientName}
          </div>
        </div>

        {showClientContact && (
          <>
            <div id="summary-client-address" className="col-span-1 sm:col-span-2">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                <MapPin size={11} className="text-slate-400 shrink-0" /> Endereço
              </label>
              <div className="text-xs text-slate-800 font-semibold font-sans break-words [word-break:break-word]">
                {clientAddress || 'Não informado'}
              </div>
            </div>

            <div id="summary-client-phone" className="col-span-1 sm:col-span-2">
              <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                <Phone size={11} className="text-slate-400 shrink-0" /> Telefone
              </label>
              <div className="text-xs text-slate-800 font-semibold font-sans">
                {client?.phone || 'Não informado'}
              </div>
            </div>
          </>
        )}

        <div id="summary-team">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Layers size={11} className="text-slate-400 shrink-0" /> Equipe
          </label>
          <div className="text-xs text-slate-800 font-semibold font-sans">
            {teamName}
          </div>
        </div>

        <div id="summary-start-hour">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Clock size={11} className="text-slate-400 shrink-0" /> Início
          </label>
          <div className="text-xs text-slate-800 font-semibold font-sans">
            {tId === 'unassigned' || tId === '' || tId === null ? 'Indefinido' : formatHour(sHour)}
          </div>
        </div>

        <div id="summary-duration">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Clock size={11} className="text-slate-400 shrink-0" /> Duração
          </label>
          <div className="text-xs text-slate-800 font-semibold font-sans">
            {dur}h {tId !== 'unassigned' && tId !== '' && tId !== null && `(até ${formatHour(sHour + dur)})`}
          </div>
        </div>

        <div id="summary-recurrence" className="col-span-1 sm:col-span-2">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Repeat size={11} className="text-slate-400 shrink-0" /> Frequência
          </label>
          <div className="text-xs text-slate-800 font-semibold font-sans">
            {isRec 
              ? `Recorrente (${recType === 'semanal' ? `Semanal aos ${sortedWeekdays.map((d: any) => {
                  if (d === Weekday.Sunday) return 'Domingos';
                  if (d === Weekday.Monday) return 'Segundas';
                  if (d === Weekday.Tuesday) return 'Terças';
                  if (d === Weekday.Wednesday) return 'Quartas';
                  if (d === Weekday.Thursday) return 'Quintas';
                  if (d === Weekday.Friday) return 'Sextas';
                  if (d === Weekday.Saturday) return 'Sábados';
                  return d;
                }).join(', ')}` : recType === 'quinzenal' ? 'quinzenal' : 'mensal'})${limDate ? ` — Até ${limDate.split('-').reverse().join('/')}` : ''}` 
              : 'Atendimento Único'}
          </div>
        </div>

        {!isRec && (
          <div id="summary-employees" className="col-span-1 sm:col-span-2">
            <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
              <Users size={11} className="text-slate-400 shrink-0" /> Funcionários Atribuídos
            </label>
            <div className="text-xs text-slate-800 font-semibold font-sans">
              {resolvedEmployees.length > 0 
                ? resolvedEmployees.map(emp => emp.name).join(', ') 
                : 'Nenhum funcionário atribuído'}
            </div>
          </div>
        )}

        {isRec && (exclusions.length > 0 || substitutions.length > 0) && (
          <div id="summary-exceptions" className="col-span-1 sm:col-span-2 border-t border-slate-100 pt-2.5 mt-1 space-y-2.5">
            {exclusions.length > 0 && (
              <div id="summary-exceptions-exclusions">
                <label className="block text-[10px] font-semibold text-rose-500 uppercase tracking-widest mb-1">
                  Cancelamentos
                </label>
                <div className="text-xs text-rose-700 font-semibold font-sans">
                  {exclusions.map((d: string) => d.split('-').reverse().join('/')).join(', ')}
                </div>
              </div>
            )}
            {substitutions.length > 0 && (
              <div id="summary-exceptions-substitutions">
                <label className="block text-[10px] font-semibold text-amber-600 uppercase tracking-widest mb-1">
                  Substituições
                </label>
                <div className="text-xs text-amber-700 font-semibold font-sans">
                  {substitutions.map((sub: any) => 
                    sub.originalDate === sub.newDate
                      ? `${sub.originalDate.split('-').reverse().join('/')} (Modificado)`
                      : `${sub.originalDate.split('-').reverse().join('/')} ➔ ${sub.newDate.split('-').reverse().join('/')}`
                  ).join('; ')}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
