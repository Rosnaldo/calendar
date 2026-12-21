import React, { createContext, useContext } from 'react';
import { useApp } from './AppContext';
import { Employee, Team } from '../types';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useTeamStore } from '../store/useTeamStore';
import { useTeamDayEmployeesStore } from '../store/useTeamDayEmployeesStore';
import { pushToast, ToastMessage } from './appHelpers';

export interface EmployeesContextType {
  employeeSearchQuery: string;
  setEmployeeSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  employees: Employee[];
  teams: Team[];
  handleSaveEmployee: (employeeData: Omit<Employee, 'id'> & { id?: string }) => void;
  handleDeleteEmployee: (id: string) => Promise<void>;
  handleSaveTeamMembers: (teamId: string, employeeIds: string[]) => void;
}

const EmployeesContext = createContext<EmployeesContextType | undefined>(undefined);

export function EmployeesProvider({ children }: { children: React.ReactNode }) {
  const { setToasts, setToastLogs, TODAY_DATE } = useApp();

  const addToast = (type: ToastMessage['type'], title: string, description: string) =>
    pushToast(setToasts, setToastLogs, type, title, description);

  const handleSaveEmployee = (employeeData: Omit<Employee, 'id'> & { id?: string }) => {
    const employeeStore = useEmployeeStore.getState();
    if (employeeData.id) {
      employeeStore.updateEmployee(employeeData.id, employeeData);
      addToast('success', 'Empregado Atualizado', `"${employeeData.name}" foi atualizado com sucesso.`);
    } else {
      employeeStore.addEmployee(employeeData);
      addToast('success', 'Empregado Cadastrado', `"${employeeData.name}" foi cadastrado com sucesso.`);
    }
  };

  const handleDeleteEmployee = async (id: string) => {
    try {
      await useEmployeeStore.getState().deleteEmployee(id);
      addToast('info', 'Empregado Removido', 'Cadastro do empregado excluído com sucesso.');
    } catch (error) {
      addToast('error', 'Empregado não excluído', error instanceof Error ? error.message : 'Tente novamente.');
    }
  };

  const handleSaveTeamMembers = (teamId: string, employeeIds: string[]) => {
    useTeamDayEmployeesStore.getState().setTeamMembers(TODAY_DATE, teamId, employeeIds);
    const teamName = useTeamStore.getState().teams.find((t) => t.id === teamId)?.name || 'Equipe';
    addToast('success', 'Equipe Atualizada', `Integrantes da equipe de "${teamName}" salvos com sucesso.`);
  };

  const employees = useEmployeeStore((state) => state.employees);
  const teams = useTeamStore((state) => state.teams);

  const employeeSearchQuery = useEmployeeStore((state) => state.employeeSearchQuery);
  const setEmployeeSearchQuery = (query: React.SetStateAction<string>) => {
    const next = typeof query === 'function' ? (query as (prev: string) => string)(employeeSearchQuery) : query;
    useEmployeeStore.getState().setEmployeeSearchQuery(next);
  };

  return (
    <EmployeesContext.Provider
      value={{
        employeeSearchQuery,
        setEmployeeSearchQuery,
        employees,
        teams,
        handleSaveEmployee,
        handleDeleteEmployee,
        handleSaveTeamMembers,
      }}
    >
      {children}
    </EmployeesContext.Provider>
  );
}

export function useEmployees() {
  const context = useContext(EmployeesContext);
  if (!context) {
    throw new Error('useEmployees must be used within an EmployeesProvider');
  }
  return context;
}
