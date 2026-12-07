import React, { createContext, useContext, useState } from 'react';
import { Employee } from '../types';

export interface EmployeeModalContextType {
  isEmployeeFormOpen: boolean;
  setIsEmployeeFormOpen: React.Dispatch<React.SetStateAction<boolean>>;
  editingEmployee: Employee | null;
  setEditingEmployee: React.Dispatch<React.SetStateAction<Employee | null>>;
  openEmployeeCreateModal: () => void;
  openEmployeeEditModal: (employee: Employee) => void;
  closeEmployeeFormModal: () => void;
}

const EmployeeModalContext = createContext<EmployeeModalContextType | undefined>(undefined);

export function EmployeeModalProvider({ children }: { children: React.ReactNode }) {
  const [isEmployeeFormOpen, setIsEmployeeFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  const openEmployeeCreateModal = () => {
    setEditingEmployee(null);
    setIsEmployeeFormOpen(true);
  };

  const openEmployeeEditModal = (employee: Employee) => {
    setEditingEmployee(employee);
    setIsEmployeeFormOpen(true);
  };

  const closeEmployeeFormModal = () => {
    setIsEmployeeFormOpen(false);
    setEditingEmployee(null);
  };

  return (
    <EmployeeModalContext.Provider
      value={{
        isEmployeeFormOpen,
        setIsEmployeeFormOpen,
        editingEmployee,
        setEditingEmployee,
        openEmployeeCreateModal,
        openEmployeeEditModal,
        closeEmployeeFormModal,
      }}
    >
      {children}
    </EmployeeModalContext.Provider>
  );
}

export function useEmployeeModal() {
  const context = useContext(EmployeeModalContext);
  if (!context) {
    throw new Error('useEmployeeModal must be used within an EmployeeModalProvider');
  }
  return context;
}
