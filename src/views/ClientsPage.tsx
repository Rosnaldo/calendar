import React from 'react';
import { ClientsProvider, useClients } from '../context/ClientsContext';
import { ClientModalProvider, useClientModal } from '../context/ClientModalContext';
import { Plus, Phone, Mail, MapPin, Pencil, Trash2 } from 'lucide-react';
import ClientFormModal from '../components/ClientFormModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { Client } from '../types';
import { useCanEdit } from '../lib/session';
import { SearchInput, matchSearchQuery } from '../components/SearchInput';
import { Pagination, usePagination } from '../components/Pagination';
import { SortableHeader, formatCreatedAt, sortList, useListSort } from '../components/SortableHeader';

export default function ClientsPage() {
  return (
    <ClientsProvider>
      <ClientModalProvider>
        <ClientsPageContent />
      </ClientModalProvider>
    </ClientsProvider>
  );
}

function ClientsPageContent() {
  const canEdit = useCanEdit();
  const {
    clientSearchQuery,
    setClientSearchQuery,
    clients,
    handleDeleteClient,
    handleSaveClient,
  } = useClients();

  const {
    isClientFormOpen,
    setIsClientFormOpen,
    editingClient,
    setEditingClient,
  } = useClientModal();

  const [deleteTargetClient, setDeleteTargetClient] = React.useState<Client | null>(null);

  // Newest first, as the server sends them.
  const { sort, toggle: toggleSort, newRecordPage } = useListSort({ by: 'createdAt', order: 'desc' });
  const list = sortList(
    clients.filter((c) => matchSearchQuery([c.name, c.email, c.phone, c.address, c.addressComplement], clientSearchQuery)),
    sort,
  );
  const pagination = usePagination(list);

  const tableContainerRef = React.useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = tableContainerRef.current;
    if (!container) return;

    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a') || target.closest('input')) {
      return;
    }

    container.dataset.isDragging = 'true';
    container.dataset.startX = String(e.pageX - container.offsetLeft);
    container.dataset.scrollLeft = String(container.scrollLeft);
    container.style.cursor = 'grabbing';
    container.style.userSelect = 'none';
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = tableContainerRef.current;
    if (!container || container.dataset.isDragging !== 'true') return;

    e.preventDefault();
    const startX = parseFloat(container.dataset.startX || '0');
    const scrollLeft = parseFloat(container.dataset.scrollLeft || '0');
    const x = e.pageX - container.offsetLeft;
    const walk = (x - startX) * 1.5; // Scroll multiplier
    container.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUpOrLeave = () => {
    const container = tableContainerRef.current;
    if (!container) return;

    container.dataset.isDragging = 'false';
    container.style.cursor = 'grab';
    container.style.userSelect = '';
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const container = tableContainerRef.current;
    if (!container) return;

    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a') || target.closest('input')) {
      return;
    }

    const touch = e.touches[0];
    container.dataset.isDragging = 'true';
    container.dataset.startX = String(touch.pageX - container.offsetLeft);
    container.dataset.scrollLeft = String(container.scrollLeft);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const container = tableContainerRef.current;
    if (!container || container.dataset.isDragging !== 'true') return;

    const touch = e.touches[0];
    const startX = parseFloat(container.dataset.startX || '0');
    const scrollLeft = parseFloat(container.dataset.scrollLeft || '0');
    const x = touch.pageX - container.offsetLeft;
    const walk = (x - startX) * 1.5; // Scroll multiplier
    container.scrollLeft = scrollLeft - walk;
  };

  const handleTouchEnd = () => {
    const container = tableContainerRef.current;
    if (!container) return;

    container.dataset.isDragging = 'false';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Listing area */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden flex flex-col p-6">
        
        {/* Outer Search block and filter by name */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-100 pb-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight font-sans">Base de Clientes</h3>
          </div>
          
          {/* Search query and action buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <SearchInput
              placeholder="Filtrar clientes por nome, endereço, e-mail..."
              value={clientSearchQuery}
              onChange={(query) => {
                setClientSearchQuery(query);
                pagination.setPage(1);
              }}
              className="w-full sm:w-72"
            />

            {canEdit && (
              <button
                onClick={() => {
                  setEditingClient(null);
                  setIsClientFormOpen(true);
                }}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm font-sans shrink-0"
              >
                <Plus size={14} />
                Novo Cliente
              </button>
            )}
          </div>
        </div>

        {/* Clients Interactive Responsive Table */}
        <div 
          ref={tableContainerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="overflow-x-auto animate-in duration-300 cursor-grab select-none"
          title="Clique e arraste para rolar horizontalmente"
        >
          <table id="clients-table" className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-slate-450 uppercase tracking-wider text-[10px] font-bold">
                <SortableHeader by="name" sort={sort} onToggle={toggleSort}>
                  Nome / Empresa
                </SortableHeader>
                <th className="py-3.5 px-4 font-semibold font-sans">Contato (Fone & E-mail)</th>
                <th className="py-3.5 px-4 font-semibold font-sans">Endereço de Atendimento</th>
                <SortableHeader by="createdAt" sort={sort} onToggle={toggleSort} className="whitespace-nowrap">
                  Cadastro
                </SortableHeader>
                {canEdit && (
                  <th className="py-3.5 px-4 font-semibold text-center w-28 font-sans">Ações</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm font-sans">
              {(() => {
                if (list.length === 0) {
                  return (
                    <tr>
                      <td colSpan={canEdit ? 5 : 4} className="py-12 text-center text-slate-500 text-xs font-medium">
                        <div className="flex flex-col items-center gap-1.5 py-4">
                          <span className="text-xl">🔍</span>
                          <p className="font-semibold text-slate-700">Nenhum cliente encontrado com o filtro "{clientSearchQuery}"</p>
                          <p className="text-[10px] text-slate-400">Tente buscar por outro termo{canEdit && " ou cadastre um novo cliente"}.</p>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return pagination.pageItems.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-4 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-800 uppercase shrink-0">
                          {client.name.substring(0, 2)}
                        </div>
                        <span className="truncate max-w-[200px]" title={client.name}>
                          {client.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs font-semibold text-slate-650">
                      <div className="space-y-1">
                        {client.phone && (
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Phone size={12} className="text-slate-400 shrink-0" />
                            <span>{client.phone}</span>
                          </div>
                        )}
                        {client.email ? (
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Mail size={12} className="text-slate-400 shrink-0" />
                            <a href={`mailto:${client.email}`} className="hover:underline hover:text-slate-850 font-medium truncate max-w-[170px]" title={client.email}>
                              {client.email}
                            </a>
                          </div>
                        ) : (
                          !client.phone && <span className="text-slate-400 italic font-normal">Sem contatos</span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs text-slate-600">
                      {client.address ? (
                        <div className="flex items-center gap-1.5 max-w-sm">
                          <MapPin size={12} className="text-slate-400 shrink-0" />
                          <span className="truncate text-slate-600 font-medium" title={`${client.address}${client.addressComplement ? ` - ${client.addressComplement}` : ''}`}>
                            {client.address}
                            {client.addressComplement ? ` - ${client.addressComplement}` : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Não informado</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-xs font-medium text-slate-600 whitespace-nowrap" title={client.createdAt ? new Date(client.createdAt).toLocaleString('pt-BR') : 'Ainda não salvo'}>
                      {formatCreatedAt(client.createdAt)}
                    </td>
                    {canEdit && (
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditingClient(client);
                              setIsClientFormOpen(true);
                            }}
                            className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                            title="Editar Cadastro"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteTargetClient(client)}
                            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Excluir Cadastro"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          itemLabel="clientes"
        />
      </div>

      <ClientFormModal
        isOpen={isClientFormOpen}
        onClose={() => {
          setIsClientFormOpen(false);
          setEditingClient(null);
        }}
        onSave={(data) => {
          handleSaveClient(data);
          // A new record: show its page when the sort says where it is (by date it is the newest).
          if (!data.id) {
            const page = newRecordPage();
            if (page !== undefined) pagination.setPage(page);
          }
        }}
        client={editingClient}
      />

      <ConfirmDeleteModal
        isOpen={!!deleteTargetClient}
        onClose={() => setDeleteTargetClient(null)}
        onConfirm={() => {
          if (deleteTargetClient) {
            handleDeleteClient(deleteTargetClient.id);
          }
        }}
        title="Excluir Cadastro de Cliente"
        message={`Tem certeza que deseja excluir o cliente "${deleteTargetClient?.name}"? Só é possível excluir clientes sem tarefas agendadas.`}
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
      />
    </div>
  );
}
