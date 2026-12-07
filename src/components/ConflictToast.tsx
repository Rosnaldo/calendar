import { AlertTriangle, CheckCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'error' | 'success' | 'info' | 'warning';
  title: string;
  description: string;
}

interface ConflictToastProps {
  toasts: ToastMessage[];
  onRemove: (id: string) => void;
}

export default function ConflictToast({ toasts, onRemove }: ConflictToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none">
      {toasts.map((toast) => {
        const theme = {
          error: {
            bg: 'bg-rose-50 border-rose-100',
            text: 'text-rose-800',
            desc: 'text-rose-600/90',
            icon: <AlertTriangle className="text-rose-500 shrink-0" size={20} />,
            bar: 'bg-rose-500'
          },
          success: {
            bg: 'bg-emerald-50 border-emerald-100',
            text: 'text-emerald-800',
            desc: 'text-emerald-600/90',
            icon: <CheckCircle className="text-emerald-500 shrink-0" size={20} />,
            bar: 'bg-emerald-500'
          },
          info: {
            bg: 'bg-indigo-50 border-indigo-100',
            text: 'text-indigo-800',
            desc: 'text-indigo-600/90',
            icon: <Info className="text-indigo-500 shrink-0" size={20} />,
            bar: 'bg-indigo-500'
          },
          warning: {
            bg: 'bg-amber-50 border-amber-100',
            text: 'text-amber-800',
            desc: 'text-amber-600/90',
            icon: <AlertTriangle className="text-amber-500 shrink-0" size={20} />,
            bar: 'bg-amber-500'
          }
        }[toast.type];

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 bg-white/95 rounded-xl border shadow-lg ${theme.bg} ${theme.text} relative overflow-hidden transition-all duration-300 animate-in slide-in-from-bottom-5`}
          >
            {/* Visual left edge accent */}
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${theme.bar}`} />
            
            <div className="pl-1 mt-0.5">{theme.icon}</div>
            
            <div className="flex-1 min-w-0 pr-4">
              <h4 className="text-sm font-semibold tracking-tight">{toast.title}</h4>
              <p className="text-xs mt-1 leading-relaxed font-sans font-medium">{toast.description}</p>
            </div>
            
            <button
              onClick={() => onRemove(toast.id)}
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 focus:outline-none transition p-0.5 rounded"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
