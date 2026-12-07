import { useState, useEffect } from 'react';
import { Team, Employee } from '../types';
import { X, Save, Check } from 'lucide-react';
import { SearchInput, matchSearchQuery } from './SearchInput';

interface TeamMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: (Team & { employeeIds?: string[] }) | null;
  employees: Employee[];
  employeeAllocations?: Record<string, string>;
  onSave: (teamId: string, employeeIds: string[]) => void;
}

export default function TeamMembersModal({
  isOpen,
  onClose,
  team,
  employees,
  employeeAllocations = {},
  onSave,
}: TeamMembersModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (isOpen && team) {
      setSelectedIds(team.employeeIds || []);
      setSearchTerm('');
    }
  }, [isOpen, team]);

  if (!isOpen || !team) return null;

  const handleToggleEmployee = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    onSave(team.id, selectedIds);
    onClose();
  };

  const filteredEmployees = employees.filter((emp) =>
    matchSearchQuery([emp.name, emp.email], searchTerm)
  );

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4" 
      id="team-members-modal-container"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] sm:max-h-[90vh] overflow-hidden border-2 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all duration-300 border-slate-900/30" 
        id="team-members-modal"
      >
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between transition-colors duration-300">
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">
                Integrantes da <span className="underline decoration-2 underline-offset-2">{team.name}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-sans">
                Selecione os empregados que fazem parte desta equipe.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition"
              id="team-members-modal-close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content list */}
        <div className="p-6 flex-1 overflow-y-auto no-scrollbar space-y-4">
          {employees.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs font-sans">
              <p className="font-semibold text-slate-700">Nenhum empregado cadastrado.</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Cadastre empregados primeiro na aba de Empregados.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Campo de Busca de Funcionários */}
              <SearchInput
                id="input-search-employee"
                placeholder="Buscar funcionário por nome ou e-mail..."
                value={searchTerm}
                onChange={setSearchTerm}
              />

              <div className="space-y-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2.5 font-sans px-1">
                  Selecione os funcionários ({selectedIds.length} selecionado{selectedIds.length !== 1 ? 's' : ''}):
                </p>

                {filteredEmployees.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 text-xs font-sans">
                    <p className="font-semibold text-slate-700">Nenhum funcionário encontrado.</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Tente buscar por outro nome ou e-mail.</p>
                  </div>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isSelected = selectedIds.includes(emp.id);
                    const allocatedTeamName = employeeAllocations[emp.id];
                    const isDisabled = !!allocatedTeamName;

                    return (
                      <button
                        key={emp.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => !isDisabled && handleToggleEmployee(emp.id)}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition text-xs font-sans font-semibold ${
                          isDisabled
                            ? 'opacity-60 bg-slate-50/60 border-slate-150 text-slate-400 cursor-not-allowed'
                            : isSelected
                              ? 'bg-slate-50 border-slate-900/15 text-slate-900 cursor-pointer'
                              : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-650 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded-full bg-slate-150 text-slate-700 flex items-center justify-center font-bold text-[10px] uppercase shrink-0">
                            {emp.name.substring(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <p className={`font-bold text-xs leading-none truncate ${isDisabled ? 'text-slate-400' : 'text-slate-900'}`}>{emp.name}</p>
                            {emp.email && <p className="text-[9px] text-slate-400 font-normal mt-1 truncate">{emp.email}</p>}
                          </div>
                        </div>
                        {isDisabled ? (
                          <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md whitespace-nowrap">
                            Alocado: {allocatedTeamName}
                          </span>
                        ) : (
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                            isSelected
                              ? 'bg-slate-950 border-slate-950 text-white'
                              : 'border-slate-200 bg-white'
                          }`}>
                            {isSelected && <Check size={12} strokeWidth={3} />}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-slate-600 hover:bg-slate-250 border border-slate-200 rounded-lg text-xs transition font-semibold font-sans cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white border border-slate-900 rounded-lg text-xs flex items-center gap-1.5 transition font-semibold font-sans cursor-pointer shadow-sm"
          >
            <Save size={14} /> Gravar Integrantes
          </button>
        </div>

      </div>
    </div>
  );
}
