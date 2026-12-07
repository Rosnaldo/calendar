import React, { createContext, useContext, useState } from 'react';
import { useApp } from './AppContext';
import { Team } from '../types';
import { useTeamStore } from '../store/useTeamStore';

export interface TeamContextType {
  teams: Team[];
  setTeams: React.Dispatch<React.SetStateAction<Team[]>>;
  isTeamMembersOpen: boolean;
  setIsTeamMembersOpen: React.Dispatch<React.SetStateAction<boolean>>;
  selectedTeamToManage: Team | null;
  setSelectedTeamToManage: React.Dispatch<React.SetStateAction<Team | null>>;
  activeTeamForMembers: Team | null;
  setActiveTeamForMembers: React.Dispatch<React.SetStateAction<Team | null>>;
  openTeamMembersModal: (team: Team) => void;
  closeTeamMembersModal: () => void;
  teamMembersByDate: Record<string, Record<string, string[]>>;
  getTeamMembersForDate: (date: string, teamId: string) => string[];
  handleSaveTeamMembersForDate: (date: string, teamId: string, employeeIds: string[]) => void;
  handleSaveTeamMembers: (teamId: string, employeeIds: string[]) => void;
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const {
    teams: appTeams = [],
    teamMembersByDate = {},
    getTeamMembersForDate = () => [],
    handleSaveTeamMembersForDate = () => {},
    TODAY_DATE = '',
    addToast = () => {},
  } = useApp();

  const handleSaveTeamMembers = (teamId: string, employeeIds: string[]) => {
    handleSaveTeamMembersForDate(TODAY_DATE, teamId, employeeIds);
    const teamName = useTeamStore.getState().teams.find((t) => t.id === teamId)?.name || 'Equipe';
    addToast('success', 'Equipe Atualizada', `Integrantes da equipe de "${teamName}" salvos com sucesso.`);
  };

  const storeTeams = useTeamStore((state) => state.teams);
  const teams = appTeams.length > 0 ? appTeams : storeTeams;

  const setTeams: React.Dispatch<React.SetStateAction<Team[]>> = (action) => {
    const current = useTeamStore.getState().teams;
    const next = typeof action === 'function' ? (action as (prev: Team[]) => Team[])(current) : action;
    useTeamStore.getState().setTeams(next);
  };

  const [isTeamMembersOpen, setIsTeamMembersOpen] = useState(false);
  const [selectedTeamToManage, setSelectedTeamToManage] = useState<Team | null>(null);
  const [activeTeamForMembers, setActiveTeamForMembers] = useState<Team | null>(null);

  const openTeamMembersModal = (team: Team) => {
    setSelectedTeamToManage(team);
    setIsTeamMembersOpen(true);
  };

  const closeTeamMembersModal = () => {
    setIsTeamMembersOpen(false);
    setSelectedTeamToManage(null);
  };

  return (
    <TeamContext.Provider
      value={{
        teams,
        setTeams,
        isTeamMembersOpen,
        setIsTeamMembersOpen,
        selectedTeamToManage,
        setSelectedTeamToManage,
        activeTeamForMembers,
        setActiveTeamForMembers,
        openTeamMembersModal,
        closeTeamMembersModal,
        teamMembersByDate,
        getTeamMembersForDate,
        handleSaveTeamMembersForDate,
        handleSaveTeamMembers,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
}

export function useOptionalTeam() {
  return useContext(TeamContext);
}

export function useTeam() {
  const context = useContext(TeamContext);
  if (!context) {
    throw new Error('useTeam must be used within a TeamProvider');
  }
  return context;
}
