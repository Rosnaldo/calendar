'use client';


import React from 'react';
import { useApp } from '../context/AppContext';
import { useTeam } from '../context/TeamContext';
import Header from './Header';
import ConflictToast from './ConflictToast';
import TeamMembersModal from './TeamMembersModal';

export default function Layout({ children }: { children: React.ReactNode }) {
  const {
    toasts,
    removeToast,
    employees,
    selectedDate,
    addToast,
  } = useApp();

  const {
    isTeamMembersOpen,
    setIsTeamMembersOpen,
    selectedTeamToManage,
    setSelectedTeamToManage,
    teams,
    getTeamMembersForDate,
    handleSaveTeamMembersForDate,
  } = useTeam();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans pb-16">
      {/* Top Application header navigation rail */}
      <Header />

      {/* Main Container workspace layout */}
      <main className="max-w-7xl mx-auto px-6 mt-6">
        {children}
      </main>

      {/* Global Team Members Modal when opened from header or page */}
      <TeamMembersModal
        isOpen={isTeamMembersOpen}
        onClose={() => {
          setIsTeamMembersOpen(false);
          setSelectedTeamToManage(null);
        }}
        team={selectedTeamToManage ? {
          ...selectedTeamToManage,
          employeeIds: getTeamMembersForDate(selectedDate, selectedTeamToManage.id)
        } : null}
        employees={employees}
        employeeAllocations={selectedTeamToManage ? (() => {
          const allocations: Record<string, string> = {};
          teams.forEach((t) => {
            if (t.id !== selectedTeamToManage.id) {
              const ids = getTeamMembersForDate(selectedDate, t.id);
              ids.forEach((empId) => {
                allocations[empId] = t.name;
              });
            }
          });
          return allocations;
        })() : {}}
        onSave={(_teamId, employeeIds) => {
          if (selectedTeamToManage) {
            handleSaveTeamMembersForDate(selectedDate, selectedTeamToManage.id, employeeIds);
            addToast('success', 'Equipe Atualizada', `Integrantes da ${selectedTeamToManage.name} salvos para a data.`);
            setIsTeamMembersOpen(false);
            setSelectedTeamToManage(null);
          }
        }}
      />

      {/* Floating System Popups Alerts for overlap errors */}
      <ConflictToast toasts={toasts} onRemove={removeToast} />
    </div>
  );
}

