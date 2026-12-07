import React, { createContext, useContext, useState } from 'react';
import { Client } from '../types';

export interface ClientModalContextType {
  isClientFormOpen: boolean;
  setIsClientFormOpen: React.Dispatch<React.SetStateAction<boolean>>;
  editingClient: Client | null;
  setEditingClient: React.Dispatch<React.SetStateAction<Client | null>>;
  isClientModalOpen: boolean;
  setIsClientModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openClientCreateModal: () => void;
  openClientEditModal: (client: Client) => void;
  closeClientFormModal: () => void;
}

const ClientModalContext = createContext<ClientModalContextType | undefined>(undefined);

export function ClientModalProvider({ children }: { children: React.ReactNode }) {
  const [isClientFormOpen, setIsClientFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);

  const openClientCreateModal = () => {
    setEditingClient(null);
    setIsClientFormOpen(true);
  };

  const openClientEditModal = (client: Client) => {
    setEditingClient(client);
    setIsClientFormOpen(true);
  };

  const closeClientFormModal = () => {
    setIsClientFormOpen(false);
    setEditingClient(null);
  };

  return (
    <ClientModalContext.Provider
      value={{
        isClientFormOpen,
        setIsClientFormOpen,
        editingClient,
        setEditingClient,
        isClientModalOpen,
        setIsClientModalOpen,
        openClientCreateModal,
        openClientEditModal,
        closeClientFormModal,
      }}
    >
      {children}
    </ClientModalContext.Provider>
  );
}

export function useClientModal() {
  const context = useContext(ClientModalContext);
  if (!context) {
    throw new Error('useClientModal must be used within a ClientModalProvider');
  }
  return context;
}
