import React, { useState, useEffect } from 'react';
import DatePicker from './DatePicker';
import { ClientAutocomplete } from './ClientAutocomplete';
import { Task, Team, Client, Employee, AnyTask } from '../types';
import { formatHour, getTimeSlots, isTaskOnDate } from '../utils';
import { X, Trash2, Save, Calendar, Clock, AlertCircle, User, Briefcase, FileText, CheckSquare, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface SingleTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    task: Omit<Task, 'id'> & { 
      id?: string;
      isRecurrent?: boolean;
    }
  ) => boolean; // returns true if success, false if overlap/fail
  onDelete?: (id: string) => void;
  task: AnyTask | null; // Null if new task
  teams: Team[];
  clients: Client[];
  defaultDate: string;
  defaultTeamId: string | null;
  defaultHour: number;
  readOnly?: boolean;
}

export default function SingleTaskModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  task,
  teams,
  clients,
  defaultDate,
  defaultTeamId,
  defaultHour,
  readOnly = false,
}: SingleTaskModalProps) {
  const { TODAY_DATE, employees, getTeamMembersForDate, tasks, exceptRecurrentTasks } = useApp();
  const [clientId, setClientId] = useState<string | 'none'>('none');
  const [teamId, setTeamId] = useState<string | 'unassigned'>('unassigned');
  const [date, setDate] = useState('');
  const [startHour, setStartHour] = useState(8.0);
  const [duration, setDuration] = useState(1.0);
  const [clientNotes, setClientNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [chosenEmployeeIds, setChosenEmployeeIds] = useState<string[]>([]);

  // Sync state with selected/edited task details or default values
  useEffect(() => {
    if (isOpen) {
      if (task) {
        setClientId(task.clientId || 'none');
        setTeamId(task.teamId || 'unassigned');
        setDate(task.date || defaultDate);
        setStartHour(task.startHour);
        setDuration(task.duration || 1.0);
        setClientNotes(task.clientNotes || '');
        setChosenEmployeeIds((task.employees || []).map(e => e.id));
      } else {
        setClientId('none');
        setTeamId(defaultTeamId || 'unassigned');
        setDate(defaultDate);
        setStartHour(defaultHour);
        setDuration(1.0);
        setClientNotes('');
        setChosenEmployeeIds([]);
      }
      setErrorMsg(null);
      setIsConfirmingDelete(false);
    }
  }, [task, isOpen, defaultDate, defaultTeamId, defaultHour]);

  // Get employees belonging to the selected team on the selected date
  const teamEmployeeIds = teamId !== 'unassigned' && getTeamMembersForDate
    ? getTeamMembersForDate(date, teamId)
    : [];

  const availableEmployees = employees.filter(e => teamEmployeeIds.includes(e.id));
  // Only employees of the current team and date count (none without a team).
  const selectedEmployeeIds = chosenEmployeeIds.filter((id) => teamEmployeeIds.includes(id));

  // Find all other tasks on the same date that overlap with the current startHour and duration
  const startA = startHour;
  const endA = startHour + duration;

  const overlappingTasks = tasks.filter(t => {
    // Exclude the current task being edited to allow selecting its current employees
    if (task && t.id === task.id) return false;
    
    // Check if the task is scheduled on the selected date
    if (!isTaskOnDate(t, date, exceptRecurrentTasks || [])) return false;

    // Exclude overlapping tasks on the same team
    if (teamId !== 'unassigned' && t.teamId === teamId) return false;

    // Check if there is a time overlap
    const startB = t.startHour;
    const endB = t.startHour + t.duration;
    return startA < endB && startB < endA;
  });

  const busyEmployeeIds = new Set<string>();
  overlappingTasks.forEach(ot => {
    let otEmployees: Employee[] = [];
    if (ot.teamId) {
      const isRec = (ot as any).isRecurrent;
      if (!isRec && ot.employees && ot.employees.length > 0) {
        otEmployees = ot.employees;
      } else {
        const empIds = getTeamMembersForDate(date, ot.teamId);
        otEmployees = empIds.map(id => employees.find(e => e.id === id)).filter(Boolean) as Employee[];
      }
    }
    otEmployees.forEach(emp => {
      busyEmployeeIds.add(emp.id);
    });
  });

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (clientId === 'none') {
      setErrorMsg('Por favor, selecione o cliente residencial para o serviço.');
      return;
    }

    // Without a choice the task gets the whole team, which is not what someone
    // who unselected every employee expects.
    const unselectedAll =
      selectedEmployeeIds.length === 0 &&
      task?.teamId === teamId &&
      (task?.employees ?? []).some((e) => teamEmployeeIds.includes(e.id));
    if (unselectedAll) {
      setErrorMsg('Selecione pelo menos um funcionário da equipe para esta tarefa.');
      return;
    }

    const assignedTeamId = teamId === 'unassigned' ? null : teamId;
    const assignedClientId = clientId === 'none' ? null : clientId;

    const success = onSave({
      ...(task && { 
        id: task.id,
        isSubstitutionTask: task.isSubstitutionTask,
        recurrentTaskId: task.recurrentTaskId,
        originalDate: task.originalDate,
      }),
      teamId: assignedTeamId,
      date,
      startHour,
      duration,
      clientId: assignedClientId,
      clientNotes: clientNotes.trim(),
      isRecurrent: false, // Ensure it is explicitly marked as non-recurrent
      employees: employees.filter(e => selectedEmployeeIds.includes(e.id) && !busyEmployeeIds.has(e.id)),
    });

    if (success) {
      onClose();
    } else {
      setErrorMsg('Erro de conflito de funcionário! Um ou mais funcionários já estão escalados para outra tarefa no mesmo horário.');
    }
  };

  // Generate hours for dropdown (6:00 to 18:30)
  const hourSlots = getTimeSlots(6, 19, 0.5);

  const baseOptions = Array.from({ length: 26 }, (_, i) => {
    const val = (i + 1) * 0.5;
    const hours = Math.floor(val);
    const mins = (val % 1) * 60;
    let label = '';
    if (hours > 0 && mins > 0) {
      label = `${hours}h 30m`;
    } else if (hours > 0) {
      label = hours === 1 ? '1 hora' : `${hours} horas`;
    } else {
      label = `${mins} min`;
    }
    return { label, value: val };
  });

  const durationOptions = [...baseOptions];
  if (duration !== undefined && !baseOptions.some(opt => opt.value === duration)) {
    const hours = Math.floor(duration);
    const mins = Math.round((duration % 1) * 60);
    let label = '';
    if (hours > 0 && mins > 0) {
      label = `${hours}h ${mins}m`;
    } else if (hours > 0) {
      label = hours === 1 ? '1 hora' : `${hours} horas`;
    } else {
      label = `${mins} min`;
    }
    const insertIdx = durationOptions.findIndex(opt => opt.value > duration);
    if (insertIdx !== -1) {
      durationOptions.splice(insertIdx, 0, { label, value: duration });
    } else {
      durationOptions.push({ label, value: duration });
    }
  }

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] overflow-hidden border-2 border-blue-500/30 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b bg-blue-50/60 border-blue-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-sm font-bold text-blue-900 font-sans leading-tight">
                {task ? 'Editar Tarefa' : 'Criar Tarefa'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 flex-1 overflow-y-auto no-scrollbar space-y-5">
          
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl text-rose-850 text-xs flex items-start gap-2.5 animate-in fade-in font-medium">
              <AlertCircle size={18} className="shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {readOnly && (
            <div className="p-3.5 bg-blue-50 border border-blue-100 rounded-xl text-blue-900 text-xs flex items-start gap-2.5">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-blue-600" />
              <div>
                <p className="font-bold font-sans">Modo de Consulta (Histórico)</p>
                <p className="opacity-90 mt-0.5 font-sans font-medium">Esta escala está consolidada no histórico de forma permanente para visualização.</p>
              </div>
            </div>
          )}

          {task?.isSubstitutionTask && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-850 text-xs flex items-start gap-2.5 font-medium animate-in fade-in">
              <AlertCircle size={18} className="shrink-0 text-amber-500 mt-0.5" />
              <div>
                <p className="font-bold font-sans">Tarefa de Substituição</p>
                <p className="text-amber-700 mt-0.5 font-sans font-medium">
                  Aviso: Esta é uma tarefa de substituição de uma regra de recorrência, com opções próprias para este dia (no lugar da ocorrência, se houver uma). Alterações feitas aqui serão salvas apenas para este dia.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {/* Client Selection */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <User size={12} className="text-slate-400" /> Cliente Residencial *
              </label>
              <ClientAutocomplete
                id="single-task-client-select"
                clients={clients}
                value={clientId}
                disabled={readOnly}
                onChange={(newId) => {
                  setClientId(newId);
                  setErrorMsg(null);
                }}
              />
            </div>

            {/* Team Selection */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <Briefcase size={12} className="text-slate-400" /> Equipe Designada
              </label>
              <select
                value={teamId}
                disabled={readOnly}
                onChange={(e) => {
                  setTeamId(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full px-3.5 py-2.5 border border-slate-200 bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/5 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-400 cursor-pointer"
              >
                <option value="unassigned">Sem Equipe (Não Atribuído)</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Employee Selection */}
            {teamId !== 'unassigned' && (
              <div className="space-y-2 animate-in fade-in duration-200">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                  <Users size={12} className="text-slate-400" /> Funcionários da Equipe
                </label>
                {availableEmployees.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-xs font-medium font-sans">
                    Nenhum funcionário escalado para esta equipe nesta data. Adicione membros à equipe na visualização principal.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-[150px] overflow-y-auto no-scrollbar border border-slate-100 p-2 rounded-xl bg-slate-50/50">
                    {availableEmployees.map((emp) => {
                      const isSelected = selectedEmployeeIds.includes(emp.id);
                      const isBusy = busyEmployeeIds.has(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          disabled={readOnly || isBusy}
                          onClick={() => {
                            if (isSelected) {
                              setChosenEmployeeIds(prev => prev.filter(id => id !== emp.id));
                            } else {
                              setChosenEmployeeIds(prev => [...prev, emp.id]);
                            }
                          }}
                          className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                            isSelected
                              ? 'border-blue-500 bg-blue-50 text-blue-900'
                              : isBusy
                                ? 'border-slate-100 bg-slate-50 text-slate-400'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          } disabled:opacity-75 disabled:cursor-not-allowed`}
                        >
                          <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                            isSelected 
                              ? 'bg-blue-600 border-blue-600 text-white' 
                              : isBusy 
                                ? 'border-slate-200 bg-slate-100' 
                                : 'border-slate-300 bg-white'
                          }`}>
                            {isSelected && (
                              <svg className="w-2.5 h-2.5 stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                          <span className="truncate flex-1">{emp.name}</span>
                          {isBusy && (
                            <span className="text-[9px] text-red-500 bg-red-50 px-1.5 py-0.5 rounded font-normal shrink-0 border border-red-100 uppercase tracking-wide">
                              Ocupado
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Date Picker */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <Calendar size={12} className="text-slate-400" /> Data do Serviço *
              </label>
              <DatePicker
                fullWidth
                value={date}
                // A substitution task stays on the date of its rule.
                disabled={readOnly || !!task?.isSubstitutionTask}
                isDateSelectable={(dateStr) => dateStr >= TODAY_DATE}
                onChange={(val) => {
                  setDate(val);
                  setErrorMsg(null);
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Start Hour */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                  <Clock size={12} className="text-slate-400" /> Início
                </label>
                <select
                  value={startHour}
                  disabled={readOnly || teamId === 'unassigned'}
                  onChange={(e) => {
                    setStartHour(parseFloat(e.target.value));
                    setErrorMsg(null);
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-200 bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/5 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-400 cursor-pointer"
                >
                  {teamId === 'unassigned' ? (
                    <option value={startHour}>Indefinido</option>
                  ) : (
                    hourSlots.map((h) => (
                      <option key={h} value={h}>
                        {formatHour(h)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Duration */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                  <Clock size={12} className="text-slate-400" /> Duração Estimada
                </label>
                <select
                  value={duration}
                  disabled={readOnly || teamId === 'unassigned'}
                  onChange={(e) => {
                    setDuration(parseFloat(e.target.value));
                    setErrorMsg(null);
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-200 bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/5 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-400 cursor-pointer"
                >
                  {durationOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Client Notes */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-sans">
                <FileText size={12} className="text-slate-400" /> Notas do Cliente / Observações
              </label>
              <textarea
                placeholder="Ex: Cuidado com o cachorro, focar na aspiração dos tapetes, limpar vidros traseiros, etc."
                rows={3}
                value={clientNotes}
                disabled={readOnly}
                onChange={(e) => setClientNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/5 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-400 placeholder:text-slate-400/85 font-sans"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 flex items-center justify-between gap-3">
          {/* Delete Action (only if editing an existing task and not readOnly) */}
          <div className="flex-1">
            {task && !readOnly && onDelete && (
              isConfirmingDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-600 font-bold animate-pulse">Tem certeza?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(task.id);
                      onClose();
                    }}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(false)}
                    className="px-3 py-2 border border-slate-200 hover:bg-slate-100/80 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer bg-white"
                  >
                    Não
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(true)}
                  className="px-4 py-2 border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 rounded-xl text-xs font-bold transition cursor-pointer bg-white flex items-center gap-1.5"
                >
                  <Trash2 size={14} /> Excluir
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 hover:bg-slate-100/80 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer bg-white"
            >
              Cancelar
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={() => handleSubmit()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                {task ? <Save size={14} /> : <CheckSquare size={14} />} {task ? 'Salvar' : 'Criar Tarefa'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
