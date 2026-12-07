import React from 'react';
import { Search, X } from 'lucide-react';

/**
 * Normaliza um texto removendo acentos/diacríticos e convertendo para minúsculas.
 */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Verifica se um texto ou conjunto de campos atende a uma query de busca
 * (case insensitive, ignora acentos/til e aceita múltiplas palavras separadas por espaço em qualquer ordem).
 */
export function matchSearchQuery(
  targets: (string | undefined | null) | (string | undefined | null)[],
  query: string
): boolean {
  const normalizedQuery = normalizeSearchText(query.trim());
  if (!normalizedQuery) return true;

  const searchTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const targetArray = Array.isArray(targets) ? targets : [targets];
  const combinedTarget = targetArray
    .filter(Boolean)
    .map((t) => normalizeSearchText(t as string))
    .join(' ');

  return searchTokens.every((token) => combinedTarget.includes(token));
}

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  id?: string;
  iconSize?: number;
}

/**
 * Componente reutilizável de Input de Busca / Autocomplete com botão de limpar e ícone.
 */
export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Buscar...',
  className = '',
  inputClassName = '',
  id,
  iconSize = 14,
  ...restProps
}) => {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search
        size={iconSize}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none shrink-0"
      />
      <input
        type="text"
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full pl-9 ${
          value ? 'pr-8' : 'pr-4'
        } py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition ${inputClassName}`}
        {...restProps}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
          title="Limpar busca"
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
};

export default SearchInput;
