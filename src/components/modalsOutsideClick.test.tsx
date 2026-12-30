import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import ClientFormModal from './ClientFormModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import EmployeeFormModal from './EmployeeFormModal';
import SingleTaskModal from './SingleTaskModal';
import TaskCreateChoiceModal from './TaskCreateChoiceModal';
import TaskEditChoiceModal from './TaskEditChoiceModal';
import TeamMembersModal from './TeamMembersModal';
import TaskModal from './recurrence-modal/TaskModal';
import { useApp } from '../context/AppContext';

jest.mock('../context/AppContext', () => ({ useApp: jest.fn() }));

const modals: Record<string, React.ComponentType<any>> = {
  ClientFormModal, ConfirmDeleteModal, EmployeeFormModal, SingleTaskModal,
  TaskCreateChoiceModal, TaskEditChoiceModal, TeamMembersModal, TaskModal,
};

it.each(Object.keys(modals))('%s não fecha ao clicar fora, só pelos seus botões', (name) => {
  (useApp as jest.Mock).mockReturnValue({
    TODAY_DATE: '2026-07-17', isDateClosed: () => false, employees: [], tasks: [], exceptRecurrentTasks: [],
    getTeamMembersForDate: () => [],
  });
  const Modal = modals[name];
  const onClose = jest.fn();
  render(
    <Modal
      isOpen onClose={onClose} onSave={jest.fn()} onConfirm={jest.fn()} onSelectChoice={jest.fn()}
      task={null} client={null} employee={null} teams={[]} clients={[]} employees={[]} allEmployees={[]}
      team={{ id: 't1', name: 'Equipe 1', slug: 'equipe-1', employeeIds: [] }} date="2026-07-17"
      defaultDate="2026-07-17" defaultTeamId={null} defaultHour={9} exceptRecurrentTasks={[]} otherTeamsMembers={[]}
      title="" description="" busyEmployeeIds={[]}
    />,
  );
  const backdrop = document.querySelector('.fixed.inset-0')!;
  expect(backdrop).toBeInTheDocument();
  fireEvent.mouseDown(backdrop);
  fireEvent.click(backdrop);
  expect(onClose).not.toHaveBeenCalled();

  const buttons = Array.from(backdrop.querySelectorAll('button'));
  const close = buttons.find((b) => /cancelar/i.test(b.textContent ?? '')) ?? buttons[0];
  fireEvent.click(close);
  expect(onClose).toHaveBeenCalled();
});
