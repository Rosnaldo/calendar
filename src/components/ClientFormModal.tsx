import React, { useState, useEffect } from 'react';
import { Client } from '../types';
import { X, Save, UserPlus, Phone, Mail, MapPin, AlertCircle } from 'lucide-react';
import { useGoogleMapsAutocomplete } from '../hooks/useGoogleMapsAutocomplete';

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (clientData: Omit<Client, 'id'> & { id?: string }) => void;
  client: Client | null;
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

export default function ClientFormModal({
  isOpen,
  onClose,
  onSave,
  client,
}: ClientFormModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressComplement, setAddressComplement] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { inputRef, hasKey, isLoaded, authError, errorType } = useGoogleMapsAutocomplete((newAddress) => {
    setAddress(newAddress);
  });

  useEffect(() => {
    if (isOpen) {
      if (client) {
        setName(client.name || '');
        setEmail(client.email || '');
        setPhone(formatPhone(client.phone || ''));
        setAddress(client.address || '');
        setAddressNumber(client.addressNumber || '');
        setAddressComplement(client.addressComplement || '');
      } else {
        setName('');
        setEmail('');
        setPhone('');
        setAddress('');
        setAddressNumber('');
        setAddressComplement('');
      }
      setErrorMsg(null);
    }
  }, [isOpen, client]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('O nome do cliente é obrigatório.');
      return;
    }
    onSave({
      id: client?.id,
      name: name.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
      addressNumber: addressNumber.trim() || undefined,
      addressComplement: addressComplement.trim() || undefined,
    });

    onClose();
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4"
    >
      <form 
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] sm:max-h-[90vh] overflow-hidden border-2 flex flex-col animate-in fade-in zoom-in-95 duration-150 transition-all duration-300 border-slate-800/30`}
      >
        
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between transition-colors duration-300 ${
          client 
            ? 'bg-slate-100/85 border-slate-200' 
            : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 font-sans leading-tight">
                {client ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-sans">
                {client ? 'Atualize as informações cadastrais do cliente.' : 'Insira as informações para registrar o cliente.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 transition"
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
              Nome Completo / Razão Social *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: ACME Corp ou João Silva"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
              Endereço Residencial / Comercial (Opcional)
            </label>
            <div className="relative">
              <MapPin size={15} className="absolute left-3 top-3.5 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                placeholder="Ex: Av. Paulista, 1000 - São Paulo"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
              />
            </div>
             {authError && (
              <span className="text-[10px] text-rose-600 mt-1 block font-medium leading-relaxed">
                {errorType === 'legacy_api_disabled' ? (
                  <span>
                    ❌ <strong>Google Maps (Places API) Desativado</strong>: O "Places API" (Legado) não está ativado no seu projeto Google Cloud. Acesse o Console Cloud, pesquise por <strong>Places API</strong> (não o "Places API (New)") e clique em "Ativar".
                  </span>
                ) : errorType === 'key_restricted' ? (
                  <span>
                    ❌ <strong>Chave de API Restrita</strong>: Sua chave de API do Google Cloud tem restrições de API que impedem o uso do "Places API". Acesse o console do Google Cloud e adicione o serviço "Places API" nas restrições da sua chave de API.
                  </span>
                ) : errorType === 'invalid_key' ? (
                  <span>
                    ❌ <strong>Chave Inválida</strong>: A chave de API do Google Maps configurada é inválida ou incorreta. Verifique se copiou a chave inteira e sem espaços nos Segredos.
                  </span>
                ) : (
                  <span>
                    ❌ <strong>Erro no Google Maps</strong>: Verifique as configurações de faturamento, ativação de APIs e restrições de chave no seu console do Google Cloud.
                  </span>
                )}
              </span>
            )}
            {!hasKey && !authError && (
              <span className="text-[10px] text-amber-600 mt-1 block font-medium">
                💡 Autocomplete desativado. Configure a chave <strong>GOOGLE_MAPS_PLATFORM_KEY</strong> nos Segredos para ativar.
              </span>
            )}
            {hasKey && !isLoaded && !authError && (
              <span className="text-[10px] text-slate-500 mt-1 block animate-pulse">
                ⏳ Carregando sugestões do Google Maps...
              </span>
            )}
            {hasKey && isLoaded && !authError && (
              <span className="text-[10px] text-emerald-600 mt-1 block font-medium">
                ✨ Autocomplete ativo (Google Maps)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
                Número
              </label>
              <input
                type="text"
                placeholder="Ex: 123 ou S/N"
                value={addressNumber}
                onChange={(e) => setAddressNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-widest mb-1.5 font-sans">
                Complementos
              </label>
              <input
                type="text"
                placeholder="Ex: Apto 42, Bloco B"
                value={addressComplement}
                onChange={(e) => setAddressComplement(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 bg-white rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition"
              />
            </div>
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
                  placeholder="Ex: contato@empresa.com"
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
            {client ? (
              <>
                <Save size={14} /> Gravar Alterações
              </>
            ) : (
              <>
                <UserPlus size={14} /> Cadastrar Cliente
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
