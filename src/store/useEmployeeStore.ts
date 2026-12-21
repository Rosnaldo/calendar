import { create } from 'zustand';
import { Employee } from '../types';
import { INITIAL_EMPLOYEES } from '../utils';
import { apiSend } from '../lib/api';
import { deleteOnServer, registerCollection, resourceSaver, text } from './sync';

interface EmployeeStoreState {
  employees: Employee[];
  employeeSearchQuery: string;

  // Actions
  setEmployees: (employees: Employee[]) => void;
  setEmployeeSearchQuery: (query: string) => void;

  addEmployee: (employee: Omit<Employee, 'id'>) => void;
  updateEmployee: (id: string, updated: Omit<Employee, 'id'>) => void;
  /** Rejects with the server's reason if the employee is still scheduled. */
  deleteEmployee: (id: string) => Promise<void>;
}

export const useEmployeeStore = create<EmployeeStoreState>((set) => ({
  employees: INITIAL_EMPLOYEES,
  employeeSearchQuery: '',

  setEmployees: (employees) => set(() => ({ employees })),

  setEmployeeSearchQuery: (query) => set({ employeeSearchQuery: query }),

  addEmployee: (employeeData) => set((state) => {
    const newEmployee: Employee = {
      ...employeeData,
      id: `emp-${Math.random().toString(36).substr(2, 9)}`,
    };
    const updated = [...state.employees, newEmployee];
    return { employees: updated };
  }),

  updateEmployee: (id, updatedData) => set((state) => {
    const updated = state.employees.map((e) =>
      e.id === id ? { ...e, ...updatedData } : e
    );
    return { employees: updated };
  }),

  deleteEmployee: (id) =>
    deleteOnServer(
      'employees',
      id,
      () => set((state) => ({ employees: state.employees.filter((e) => e.id !== id) })),
      ['team-day-employees', 'recurrent-tasks'],
    ),
}));

registerCollection<Employee>({
  name: 'employees',
  order: 0,
  items: () => useEmployeeStore.getState().employees,
  key: (e) => e.id,
  payload: (e) => ({ id: e.id, name: e.name.trim(), phone: text(e.phone), email: text(e.email) }),
  save: resourceSaver('/api/employees', apiSend),
  remove: (id) => apiSend('DELETE', `/api/employees/${encodeURIComponent(id)}`),
  subscribe: (onChange) =>
    useEmployeeStore.subscribe((state, prev) => {
      if (state.employees !== prev.employees) onChange();
    }),
});
