import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';
import { Client } from '../types';

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

interface ClientAutocompleteProps {
  id?: string;
  clients: Client[];
  value: string; // client id or 'none'
  disabled?: boolean;
  onChange: (clientId: string) => void;
  placeholder?: string;
  className?: string;
}

export const ClientAutocomplete: React.FC<ClientAutocompleteProps> = ({
  id = 'client-select',
  clients,
  value,
  disabled = false,
  onChange,
  placeholder = 'Selecione ou busque o cliente...',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedClient = useMemo(() => {
    if (!value || value === 'none') return null;
    return clients.find((c) => c.id === value) || null;
  }, [clients, value]);

  // Filter clients based on case-insensitive and accent-insensitive matching
  const filteredClients = useMemo(() => {
    if (!searchTerm.trim()) {
      return clients;
    }
    const normalizedSearch = normalizeText(searchTerm);
    return clients.filter((c) => {
      const name = normalizeText(c.name || '');
      const phone = normalizeText(c.phone || '');
      const address = normalizeText(c.address || '');
      const email = normalizeText(c.email || '');
      return (
        name.includes(normalizedSearch) ||
        phone.includes(normalizedSearch) ||
        address.includes(normalizedSearch) ||
        email.includes(normalizedSearch)
      );
    });
  }, [clients, searchTerm]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSelectClient = (clientId: string) => {
    onChange(clientId);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('none');
    setSearchTerm('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredClients.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredClients.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < filteredClients.length) {
        handleSelectClient(filteredClients[highlightedIndex].id);
      } else if (filteredClients.length === 1) {
        handleSelectClient(filteredClients[0].id);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Hidden select element for DOM tests & accessibility */}
      <select
        id={id}
        value={value || 'none'}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
      >
        <option value="none">Selecione o cliente...</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} {c.phone ? ` - ${c.phone}` : ''}
          </option>
        ))}
      </select>

      {/* Main Autocomplete Input Container */}
      <div
        className={`flex items-center gap-2 px-3.5 py-2.5 border rounded-xl bg-white text-xs text-slate-800 transition shadow-2xs ${
          disabled
            ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
            : isOpen
            ? 'border-slate-800 ring-2 ring-slate-900/5'
            : 'border-slate-200 hover:border-slate-300 cursor-pointer'
        }`}
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            if (inputRef.current) {
              inputRef.current.focus();
            }
          }
        }}
      >
        <Search size={14} className="text-slate-400 shrink-0" />

        {isOpen ? (
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            disabled={disabled}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setHighlightedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={selectedClient ? selectedClient.name : placeholder}
            className="w-full bg-transparent text-xs font-medium text-slate-800 focus:outline-none placeholder:text-slate-400"
            autoFocus
          />
        ) : (
          <div className="flex-1 flex items-center justify-between min-w-0 overflow-hidden">
            {selectedClient ? (
              <span className="font-semibold text-slate-900 truncate">
                {selectedClient.name}
                {selectedClient.phone && (
                  <span className="font-normal text-slate-500 ml-1.5">
                    ({selectedClient.phone})
                  </span>
                )}
              </span>
            ) : (
              <span className="text-slate-400 italic truncate">{placeholder}</span>
            )}
          </div>
        )}

        {/* Clear & Dropdown Indicator */}
        <div className="flex items-center gap-1 shrink-0">
          {!disabled && selectedClient && (
            <button
              type="button"
              onClick={handleClear}
              title="Limpar seleção"
              className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-100 transition cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
          <ChevronDown
            size={14}
            className={`text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>

      {/* Options Dropdown List */}
      {isOpen && !disabled && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto p-1 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
          {filteredClients.length === 0 ? (
            <div className="px-3 py-2.5 text-slate-400 italic text-center">
              Nenhum cliente encontrado
            </div>
          ) : (
            filteredClients.map((client, index) => {
              const isSelected = client.id === value;
              const isHighlighted = index === highlightedIndex;

              return (
                <div
                  key={client.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectClient(client.id);
                  }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white font-semibold'
                      : isHighlighted
                      ? 'bg-slate-100 text-slate-900 font-medium'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-medium">{client.name}</div>
                    {(client.phone || client.address) && (
                      <div
                        className={`text-[10px] truncate ${
                          isSelected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {client.phone}
                        {client.phone && client.address ? ' • ' : ''}
                        {client.address}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check size={14} className="shrink-0 text-white" />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
