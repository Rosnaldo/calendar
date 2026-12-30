import { render, screen, fireEvent } from '@testing-library/react';
import TaskChoiceModal from './TaskChoiceModal';
import { TaskChoiceAction } from '../types';

describe('TaskChoiceModal', () => {
  const props = {
    isOpen: true,
    onClose: jest.fn(),
    teamName: 'Equipe Alfa',
    startHour: 9.5,
    date: '2026-07-26',
    clientName: 'Cliente X',
    onSelectChoice: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('na criação mostra equipe e horário, sem os dados de um card existente', () => {
    render(<TaskChoiceModal {...props} actionType={TaskChoiceAction.Create} />);
    expect(screen.getByText('Criação')).toBeInTheDocument();
    expect(screen.getByText('Equipe Alfa')).toBeInTheDocument();
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(screen.queryByText('Cliente X')).not.toBeInTheDocument();
    expect(screen.queryByText('Frequência')).not.toBeInTheDocument();
  });

  it.each([
    [TaskChoiceAction.Edit, 'Equipe Alfa', '09:30 - 11:30 (2h)'],
    [TaskChoiceAction.Move, 'Equipe Alfa (alterado)', '09:30 - 11:30 (2h)'],
    [TaskChoiceAction.Resize, 'Equipe Alfa', '09:30 - 11:30 (2h) (alterado)'],
  ])('na edição (%s) mostra cliente e frequência e destaca o que mudou', (actionType, team, time) => {
    render(<TaskChoiceModal {...props} actionType={actionType} duration={2} />);
    expect(screen.getByRole('heading', { name: 'Edição' })).toBeInTheDocument();
    expect(screen.getByText('Cliente X')).toBeInTheDocument();
    expect(screen.getByText('Atendimento Único')).toBeInTheDocument();
    for (const text of [team, time]) {
      const value = screen.getByText(text);
      expect(value.classList.contains('text-emerald-600')).toBe(text.endsWith('(alterado)'));
    }
  });

  it('ao mover só o horário, destaca o horário e não a equipe', () => {
    render(<TaskChoiceModal {...props} actionType={TaskChoiceAction.Move} teamChanged={false} timeChanged />);
    expect(screen.getByText('Equipe Alfa')).toBeInTheDocument();
    expect(screen.getByText('09:30 (alterado)')).toHaveClass('text-emerald-600');
  });

  it.each(Object.values(TaskChoiceAction))('os botões Única e Recorrente escolhem o alvo (%s)', (actionType) => {
    render(<TaskChoiceModal {...props} actionType={actionType} />);
    fireEvent.click(screen.getByRole('button', { name: 'Única' }));
    expect(props.onSelectChoice).toHaveBeenLastCalledWith('single');
    fireEvent.click(screen.getByRole('button', { name: 'Recorrente' }));
    expect(props.onSelectChoice).toHaveBeenLastCalledWith('recurrent');
  });

  it('fecha pelo botão de fechar e por Cancelar', () => {
    render(<TaskChoiceModal {...props} actionType={TaskChoiceAction.Create} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent.click(screen.getByText('Cancelar'));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });
});
