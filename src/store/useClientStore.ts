import { create } from 'zustand';
import { Client } from '../types';
import { INITIAL_CLIENTS } from '../utils';
import { useTaskStore } from './useTaskStore';
import { apiSend } from '../lib/api';
import { registerCollection, resourceSaver, text } from './sync';

interface ClientStoreState {
  clients: Client[];
  clientSearchQuery: string;

  // Actions
  setClients: (clients: Client[]) => void;
  setClientSearchQuery: (query: string) => void;

  addClient: (clientData: Omit<Client, 'id'>) => Client;
  updateClient: (id: string, updatedData: Omit<Client, 'id'>) => void;
  deleteClient: (id: string) => void;
}

export const useClientStore = create<ClientStoreState>((set) => ({
  clients: INITIAL_CLIENTS,
  clientSearchQuery: '',

  setClients: (clients) => set(() => ({ clients })),

  setClientSearchQuery: (query) => set({ clientSearchQuery: query }),

  addClient: (clientData) => {
    const newClient: Client = {
      ...clientData,
      id: `client-${Math.random().toString(36).substr(2, 9)}`,
    };
    set((state) => {
      const currentClients = Array.isArray(state.clients) ? state.clients : [];
      const updated = [newClient, ...currentClients];
      return {
        clients: updated,
        clientSearchQuery: '',
      };
    });
    return newClient;
  },

  updateClient: (id, updatedData) => set((state) => {
    const updated = state.clients.map((c) =>
      c.id === id ? { ...c, ...updatedData } : c
    );
    return { clients: updated };
  }),

  deleteClient: (id) => set((state) => {
    const updated = state.clients.filter((c) => c.id !== id);

    // Clean up associated tasks in useTaskStore
    const taskStore = useTaskStore.getState();
    const nextTasks = taskStore.tasks.filter((t) => t.clientId !== id && t.clientId && t.clientId !== 'none');
    const nextRecurrentTasks = taskStore.recurrentTasks.filter((t) => t.clientId !== id && t.clientId && t.clientId !== 'none');

    taskStore.setTasks(nextTasks);
    taskStore.setRecurrentTasks(nextRecurrentTasks);

    return { clients: updated };
  }),
}));

registerCollection<Client>({
  name: 'clients',
  order: 0,
  items: () => useClientStore.getState().clients,
  key: (c) => c.id,
  payload: (c) => ({
    id: c.id,
    name: c.name.trim(),
    address: text(c.address),
    addressNumber: text(c.addressNumber),
    addressComplement: text(c.addressComplement),
    phone: text(c.phone),
    email: text(c.email),
  }),
  save: resourceSaver('/api/clients', apiSend),
  remove: (id) => apiSend('DELETE', `/api/clients/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useClientStore.subscribe((state, prev) => {
      if (state.clients !== prev.clients) onChange();
    }),
});
