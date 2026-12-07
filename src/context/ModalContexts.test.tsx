import { render, act } from '@testing-library/react';
import { AppProvider } from './AppContext';
import { ClientsProvider, useClients, ClientsContextType } from './ClientsContext';
import { ClientModalProvider, useClientModal, ClientModalContextType } from './ClientModalContext';
import { EmployeesProvider, useEmployees, EmployeesContextType } from './EmployeesContext';
import { EmployeeModalProvider, useEmployeeModal, EmployeeModalContextType } from './EmployeeModalContext';
import { TeamProvider, useTeam, TeamContextType } from './TeamContext';
import { TaskProvider, useTask, TaskContextType } from './TaskContext';
import { TaskModalProvider, useTaskModal, TaskModalContextType } from './TaskModalContext';
import { useClientStore } from '../store/useClientStore';
import { useEmployeeStore } from '../store/useEmployeeStore';
import { useTeamStore } from '../store/useTeamStore';
import { useTaskStore } from '../store/useTaskStore';
import { Client, Employee, RecurrentTask, Task, Team, Weekday } from '../types';

describe('Contexts de Modais (ClientModalContext, EmployeeModalContext, TeamContext, TaskModalContext)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores não devem manter estados de modais', () => {
    const clientState = useClientStore.getState() as unknown as Record<string, unknown>;
    expect(clientState.isClientFormOpen).toBeUndefined();
    expect(clientState.editingClient).toBeUndefined();
    expect(clientState.isClientModalOpen).toBeUndefined();

    const employeeState = useEmployeeStore.getState() as unknown as Record<string, unknown>;
    expect(employeeState.isEmployeeFormOpen).toBeUndefined();
    expect(employeeState.editingEmployee).toBeUndefined();
    expect(employeeState.isTeamMembersOpen).toBeUndefined();
    expect(employeeState.selectedTeamToManage).toBeUndefined();

    const teamState = useTeamStore.getState() as unknown as Record<string, unknown>;
    expect(teamState.isTeamMembersOpen).toBeUndefined();
    expect(teamState.selectedTeamToManage).toBeUndefined();

    const taskState = useTaskStore.getState() as unknown as Record<string, unknown>;
    expect(taskState.isModalOpen).toBeUndefined();
    expect(taskState.isSingleModalOpen).toBeUndefined();
    expect(taskState.isCreateChoiceModalOpen).toBeUndefined();
    expect(taskState.isChoiceModalOpen).toBeUndefined();
  });

  it('ClientsContext não deve expor estados de modais de cliente', () => {
    let ctx!: ClientsContextType;
    function Consumer() {
      ctx = useClients();
      return null;
    }

    render(
      <AppProvider>
        <ClientsProvider>
          <Consumer />
        </ClientsProvider>
      </AppProvider>
    );

    const value = ctx as unknown as Record<string, unknown>;
    expect(value.isClientFormOpen).toBeUndefined();
    expect(value.editingClient).toBeUndefined();
    expect(value.isClientModalOpen).toBeUndefined();
    expect(value.openClientEditModal).toBeUndefined();
  });

  it('ClientModalContext deve gerenciar os estados de modais de cliente', () => {
    let ctx!: ClientModalContextType;
    function Consumer() {
      ctx = useClientModal();
      return null;
    }

    render(
      <ClientModalProvider>
        <Consumer />
      </ClientModalProvider>
    );

    expect(ctx.isClientFormOpen).toBe(false);
    expect(ctx.editingClient).toBeNull();
    expect(ctx.isClientModalOpen).toBe(false);

    const sampleClient: Client = { id: 'c1', name: 'Cliente A' };

    act(() => {
      ctx.openClientEditModal(sampleClient);
      ctx.setIsClientModalOpen(true);
    });

    expect(ctx.isClientFormOpen).toBe(true);
    expect(ctx.editingClient?.id).toBe('c1');
    expect(ctx.isClientModalOpen).toBe(true);

    act(() => {
      ctx.closeClientFormModal();
      ctx.setIsClientModalOpen(false);
    });

    expect(ctx.isClientFormOpen).toBe(false);
    expect(ctx.editingClient).toBeNull();
    expect(ctx.isClientModalOpen).toBe(false);
  });

  it('EmployeesContext não deve expor estados de modais de funcionário', () => {
    let ctx!: EmployeesContextType;
    function Consumer() {
      ctx = useEmployees();
      return null;
    }

    render(
      <AppProvider>
        <EmployeesProvider>
          <Consumer />
        </EmployeesProvider>
      </AppProvider>
    );

    const value = ctx as unknown as Record<string, unknown>;
    expect(value.isEmployeeFormOpen).toBeUndefined();
    expect(value.editingEmployee).toBeUndefined();
    expect(value.openEmployeeEditModal).toBeUndefined();
  });

  it('EmployeeModalContext deve gerenciar os estados de modais de funcionário', () => {
    let ctx!: EmployeeModalContextType;
    function Consumer() {
      ctx = useEmployeeModal();
      return null;
    }

    render(
      <EmployeeModalProvider>
        <Consumer />
      </EmployeeModalProvider>
    );

    expect(ctx.isEmployeeFormOpen).toBe(false);
    expect(ctx.editingEmployee).toBeNull();

    const sampleEmployee: Employee = { id: 'e1', name: 'Funcionário A' };

    act(() => {
      ctx.openEmployeeEditModal(sampleEmployee);
    });

    expect(ctx.isEmployeeFormOpen).toBe(true);
    expect(ctx.editingEmployee?.id).toBe('e1');

    act(() => {
      ctx.closeEmployeeFormModal();
    });

    expect(ctx.isEmployeeFormOpen).toBe(false);
    expect(ctx.editingEmployee).toBeNull();
  });

  it('TeamContext deve gerenciar os estados de modais de equipe', () => {
    let ctx!: TeamContextType;
    function Consumer() {
      ctx = useTeam();
      return null;
    }

    render(
      <AppProvider>
        <TeamProvider>
          <Consumer />
        </TeamProvider>
      </AppProvider>
    );

    expect(ctx.isTeamMembersOpen).toBe(false);
    expect(ctx.selectedTeamToManage).toBeNull();
    expect(ctx.activeTeamForMembers).toBeNull();

    const sampleTeam: Team = { id: 'team-1', name: 'Equipe Alfa', slug: 'equipe-alfa' };

    act(() => {
      ctx.openTeamMembersModal(sampleTeam);
      ctx.setActiveTeamForMembers(sampleTeam);
    });

    expect(ctx.isTeamMembersOpen).toBe(true);
    expect(ctx.selectedTeamToManage?.id).toBe('team-1');
    expect(ctx.activeTeamForMembers?.id).toBe('team-1');

    act(() => {
      ctx.closeTeamMembersModal();
      ctx.setActiveTeamForMembers(null);
    });

    expect(ctx.isTeamMembersOpen).toBe(false);
    expect(ctx.selectedTeamToManage).toBeNull();
    expect(ctx.activeTeamForMembers).toBeNull();
  });

  it('TaskContext não deve expor estados de modais de tarefa', () => {
    let ctx!: TaskContextType;
    function Consumer() {
      ctx = useTask();
      return null;
    }

    render(
      <AppProvider>
        <TaskModalProvider>
          <TaskProvider>
            <Consumer />
          </TaskProvider>
        </TaskModalProvider>
      </AppProvider>
    );

    const value = ctx as unknown as Record<string, unknown>;
    expect(value.isModalOpen).toBeUndefined();
    expect(value.isSingleModalOpen).toBeUndefined();
    expect(value.isCreateChoiceModalOpen).toBeUndefined();
    expect(value.isChoiceModalOpen).toBeUndefined();
    expect(value.modalEditTask).toBeUndefined();
    expect(typeof ctx.handleChoiceSelect).toBe('function');
  });

  it('TaskProvider deve exigir TaskModalProvider', () => {
    function Consumer() {
      useTask();
      return null;
    }
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <AppProvider>
          <TaskProvider>
            <Consumer />
          </TaskProvider>
        </AppProvider>
      )
    ).toThrow('useTaskModal must be used within a TaskModalProvider');
    spy.mockRestore();
  });

  it('TaskModalContext deve gerenciar os estados e fluxos dos modais de tarefa', () => {
    let ctx!: TaskModalContextType;
    function Consumer() {
      ctx = useTaskModal();
      return null;
    }

    render(
      <TaskModalProvider>
        <Consumer />
      </TaskModalProvider>
    );

    expect(ctx.isCreateChoiceModalOpen).toBe(false);
    expect(ctx.isSingleModalOpen).toBe(false);
    expect(ctx.isModalOpen).toBe(false);
    expect(ctx.isChoiceModalOpen).toBe(false);

    act(() => {
      ctx.triggerNewTaskOnRow('team-1', 10.5);
    });

    expect(ctx.isCreateChoiceModalOpen).toBe(true);
    expect(ctx.modalDefaultTeamId).toBe('team-1');
    expect(ctx.modalDefaultHour).toBe(10.5);

    act(() => {
      ctx.handleCreateChoiceSelect('single');
    });

    expect(ctx.isCreateChoiceModalOpen).toBe(false);
    expect(ctx.isSingleModalOpen).toBe(true);

    const singleTask: Task = {
      id: 't-single',
      teamId: 'team-1',
      date: '2026-07-01',
      startHour: 9,
      duration: 2,
      clientId: 'client-1',
      clientNotes: '',
      isRecurrent: false,
      employees: [],
    };

    act(() => {
      ctx.setIsSingleModalOpen(false);
      ctx.triggerEditTask(singleTask);
    });

    expect(ctx.isSingleModalOpen).toBe(true);
    expect(ctx.modalEditTask?.id).toBe('t-single');

    const recurrentTask: RecurrentTask = {
      id: 't-rec',
      teamId: 'team-1',
      date: '2026-07-01',
      startHour: 11,
      duration: 1.5,
      clientId: 'client-1',
      clientNotes: '',
      isRecurrent: true,
      recurrenceType: 'semanal',
      recurrenceWeekdays: [Weekday.Wednesday],
    };

    act(() => {
      ctx.setIsSingleModalOpen(false);
      ctx.triggerEditTask(recurrentTask);
    });

    expect(ctx.isChoiceModalOpen).toBe(true);
    expect(ctx.choiceModalAction).toBe('click');
    expect(ctx.choiceModalTask?.id).toBe('t-rec');

    act(() => {
      ctx.handleChoiceCancel();
    });

    expect(ctx.isChoiceModalOpen).toBe(false);
    expect(ctx.choiceModalTask).toBeNull();
  });
});
