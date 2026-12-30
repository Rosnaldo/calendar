import { render, screen, fireEvent } from '@testing-library/react';
import TaskChoiceModal from './TaskChoiceModal';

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
    render(<TaskChoiceModal {...props} actionType="create" />);
    expect(screen.getByText('O que deseja criar?')).toBeInTheDocument();
    expect(screen.getByText('Equipe Alfa')).toBeInTheDocument();
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(screen.queryByText('Cliente X')).not.toBeInTheDocument();
    expect(screen.queryByText('Frequência')).not.toBeInTheDocument();
  });

  it.each([
    ['click', 'Como deseja editar?'],
    ['drag', 'Como deseja reagendar?'],
    ['resize', 'Como deseja redimensionar?'],
  ] as const)('na edição (%s) mostra também cliente e frequência', (actionType, title) => {
    render(<TaskChoiceModal {...props} actionType={actionType} duration={2} />);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText('Cliente X')).toBeInTheDocument();
    expect(screen.getByText('09:30 - 11:30 (2h)')).toBeInTheDocument();
    expect(screen.getByText('Atendimento Único')).toBeInTheDocument();
  });

  it.each(['create', 'click', 'drag', 'resize'] as const)('os botões Única e Recorrente escolhem o alvo (%s)', (actionType) => {
    render(<TaskChoiceModal {...props} actionType={actionType} />);
    fireEvent.click(screen.getByRole('button', { name: 'Única' }));
    expect(props.onSelectChoice).toHaveBeenLastCalledWith('single');
    fireEvent.click(screen.getByRole('button', { name: 'Recorrente' }));
    expect(props.onSelectChoice).toHaveBeenLastCalledWith('recurrent');
  });

  it('fecha pelo botão de fechar e por Cancelar', () => {
    render(<TaskChoiceModal {...props} actionType="create" />);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    fireEvent.click(screen.getByText('Cancelar'));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });
});
