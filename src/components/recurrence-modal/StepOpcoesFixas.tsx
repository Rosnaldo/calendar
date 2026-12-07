import React from 'react';
import { Clock, User, Users, FileText } from 'lucide-react';
import { useRecurrenceModal } from '../../context/RecurrenceModalContext';
import { useRecurrence } from '../../context/RecurrenceContext';
import { formatHour } from '../../utils';
import { ClientAutocomplete } from '../ClientAutocomplete';

const StepOpcoesFixas: React.FC = () => {
  const {
    clients,
    teams,
    readOnly,
    setErrorMsg,
  } = useRecurrenceModal();
  const {
    clientId,
    setClientId,
    teamId,
    setTeamId,
    startHour,
    setStartHour,
    duration,
    setDuration,
    clientNotes,
    setClientNotes,
    hourSlots,
    durationOptions,
  } = useRecurrence();

  return (
    <div id="step-opcoes-fixas-container" className="space-y-4 animate-in fade-in duration-200">
      {/* Client Selection */}
      <div id="client-selection-field">
        <label htmlFor="client-select" className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
          <User size={12} className="text-slate-400" /> Cliente Residencial *
        </label>
        <ClientAutocomplete
          id="client-select"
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
      <div id="team-selection-field">
        <label htmlFor="team-select" className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
          <Users size={12} className="text-slate-400" /> Equipe Designada
        </label>
        <select
          id="team-select"
          value={teamId}
          disabled={readOnly}
          onChange={(e) => {
            setTeamId(e.target.value);
            setErrorMsg(null);
          }}
          className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
        >
          <option value="unassigned">Sem Equipe (Não Atribuído)</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <div id="time-duration-fields" className="grid grid-cols-2 gap-4">
        {/* Start Hour */}
        <div id="start-hour-field">
          <label htmlFor="start-hour-select" className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
            <Clock size={12} /> Início
          </label>
          <select
            id="start-hour-select"
            value={startHour}
            disabled={readOnly || teamId === 'unassigned'}
            onChange={(e) => {
              setStartHour(parseFloat(e.target.value));
              setErrorMsg(null);
            }}
            className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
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
        <div id="duration-field">
          <label htmlFor="duration-select" className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
            <Clock size={12} className="text-slate-400" /> Duração Estimada
          </label>
          <select
            id="duration-select"
            value={duration}
            disabled={readOnly || teamId === 'unassigned'}
            onChange={(e) => {
              setDuration(parseFloat(e.target.value));
              setErrorMsg(null);
            }}
            className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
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
      <div id="client-notes-field">
        <label htmlFor="client-notes-textarea" className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 flex items-center gap-1">
          <FileText size={12} className="text-slate-400" /> Notas do Cliente / Observações da Residência
        </label>
        <textarea
          id="client-notes-textarea"
          placeholder="Ex: Cuidado com o cachorro, focar na aspiração dos tapetes, limpar vidros traseiros, etc."
          rows={4}
          value={clientNotes}
          disabled={readOnly}
          onChange={(e) => setClientNotes(e.target.value)}
          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
        />
      </div>
    </div>
  );
};

export default StepOpcoesFixas;
