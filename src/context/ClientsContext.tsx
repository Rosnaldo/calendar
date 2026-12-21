import React, { createContext, useContext } from 'react';
import { useApp } from './AppContext';
import { Client } from '../types';
import { useClientStore } from '../store/useClientStore';
import { pushToast, ToastMessage } from './appHelpers';

export interface ClientsContextType {
  clientSearchQuery: string;
  setClientSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  clients: Client[];
  handleSaveClient: (clientData: Omit<Client, 'id'> & { id?: string }) => void;
  handleAddClient: (newClientData: Omit<Client, 'id'>) => void;
  handleDeleteClient: (id: string) => Promise<void>;
}

const ClientsContext = createContext<ClientsContextType | undefined>(undefined);

export function ClientsProvider({ children }: { children: React.ReactNode }) {
  const { setToasts, setToastLogs } = useApp();

  const addToast = (type: ToastMessage['type'], title: string, description: string) =>
    pushToast(setToasts, setToastLogs, type, title, description);

  const handleSaveClient = (clientData: Omit<Client, 'id'> & { id?: string }) => {
    const clientStore = useClientStore.getState();
    if (clientData.id) {
      clientStore.updateClient(clientData.id, clientData);
      addToast('success', 'Cliente Atualizado', `"${clientData.name}" foi atualizado com sucesso.`);
    } else {
      const newClient = clientStore.addClient(clientData);
      addToast('success', 'Cliente Cadastrado', `"${newClient.name}" foi cadastrado com sucesso.`);
    }
  };

  const handleAddClient = (newClientData: Omit<Client, 'id'>) => {
    const newClient = useClientStore.getState().addClient(newClientData);
    addToast('success', 'Cliente Cadastrado', `"${newClient.name}" foi cadastrado com sucesso.`);
  };

  const handleDeleteClient = async (id: string) => {
    try {
      await useClientStore.getState().deleteClient(id);
      addToast('info', 'Cliente Removido', 'Cadastro excluído com sucesso.');
    } catch (error) {
      addToast('error', 'Cliente não excluído', error instanceof Error ? error.message : 'Tente novamente.');
    }
  };

  const clients = useClientStore((state) => state.clients);

  const clientSearchQuery = useClientStore((state) => state.clientSearchQuery);
  const setClientSearchQuery = (query: React.SetStateAction<string>) => {
    const next = typeof query === 'function' ? (query as (prev: string) => string)(clientSearchQuery) : query;
    useClientStore.getState().setClientSearchQuery(next);
  };

  return (
    <ClientsContext.Provider
      value={{
        clientSearchQuery,
        setClientSearchQuery,
        clients,
        handleSaveClient,
        handleAddClient,
        handleDeleteClient,
      }}
    >
      {children}
    </ClientsContext.Provider>
  );
}

export function useClients() {
  const context = useContext(ClientsContext);
  if (!context) {
    throw new Error('useClients must be used within a ClientsProvider');
  }
  return context;
}
