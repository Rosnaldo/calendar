import React, { useState, useEffect } from 'react';
import { Employee } from '../types';
import { X, Save, UserPlus, Phone, Mail, AlertCircle } from 'lucide-react';

interface EmployeeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employeeData: Omit<Employee, 'id'> & { id?: string }) => void;
  employee: Employee | null;
}

const formatPhone = (value: string): string => {
  const cleaned = value.replace(/\D/g, '');
  const truncated = cleaned.slice(0, 11);
  if (truncated.length <= 2) {
    return truncated.length > 0 ? `(${truncated}` : '';
  }
  if (truncated.length <= 6) {
    return `(${truncated.slice(0, 2)}) ${truncated.slice(2)}`;
  }
  if (truncated.length <= 10) {
    return `(${truncated.slice(0, 2)}) ${truncated.slice(2, 6)}-${truncated.slice(6)}`;
  }
  return `(${truncated.slice(0, 2)}) ${truncated.slice(2, 7)}-${truncated.slice(7)}`;
};

export default function EmployeeFormModal({
  isOpen,
  onClose,
  onSave,
  employee,
}: EmployeeFormModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (employee) {
        setName(employee.name || '');
        setEmail(employee.email || '');
        setPhone(formatPhone(employee.phone || ''));
      } else {
        setName('');
        setEmail('');
        setPhone('');
      }
      setErrorMsg(null);
    }
  }, [isOpen, employee]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('O nome do empregado é obrigatório.');
      return;
    }

    onSave({
      id: employee?.id,
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
    });

    onClose();
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
      id="employee-form-modal-container"
    >
      <form 
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] overflow-hidden border-2 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all duration-300 ${
          employee ? 'border-slate-800/30' : 'border-slate-900/30'
        }`}
        id="employee-form-modal"
      >
        
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between transition-colors duration-300 ${
          employee 
            ? 'bg-slate-100/85 border-slate-200' 
            : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">
                {employee ? 'Editar Empregado' : 'Cadastrar Novo Empregado'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-sans">
                {employee ? 'Atualize as informações cadastrais do empregado.' : 'Insira as informações para registrar o empregado.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition"
              id="employee-modal-close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body Form */}
        <div className="p-6 flex-1 overflow-y-auto no-scrollbar space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-800 text-sm flex items-start gap-2.5">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
              Nome Completo *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: João da Silva ou Beatriz Santos"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
                Telefone de Contato
              </label>
              <div className="relative">
                <Phone size={14} className="absolute left-3 top-3.5 text-slate-400" />
                <input
                  type="tel"
                  placeholder="Ex: (11) 99999-9999"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  maxLength={15}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
                E-mail Principal
              </label>
              <div className="relative">
                <Mail size={14} className="absolute left-3 top-3.5 text-slate-400" />
                <input
                  type="email"
                  placeholder="Ex: joao.silva@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
                />
              </div>
            </div>
          </div>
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
            type="submit"
            className="px-3 py-1.5 text-white border rounded-lg text-xs flex items-center gap-1.5 transition font-semibold font-sans cursor-pointer shadow-sm bg-slate-800 hover:bg-slate-700 border-slate-800"
          >
            {employee ? (
              <>
                <Save size={14} /> Gravar Alterações
              </>
            ) : (
              <>
                <UserPlus size={14} /> Cadastrar Empregado
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
