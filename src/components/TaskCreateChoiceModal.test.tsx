import { render, screen, fireEvent } from '@testing-library/react';
import TaskCreateChoiceModal from './TaskCreateChoiceModal';

describe('TaskCreateChoiceModal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    teamName: 'Equipe Alfa',
    startHour: 9.5,
    date: '2026-07-26',
    onSelectChoice: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renderiza o modal de decisão de criação com dados da célula selecionada', () => {
    render(<TaskCreateChoiceModal {...defaultProps} />);

    expect(screen.getByText('O que deseja criar?')).toBeInTheDocument();
    expect(screen.getByText('Equipe Alfa')).toBeInTheDocument();
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tarefa Única/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Regra de Recorrência/i })).toBeInTheDocument();
  });

  it('dispara onSelectChoice("single") ao clicar no botão de Tarefa Única no footer', () => {
    render(<TaskCreateChoiceModal {...defaultProps} />);

    const singleBtn = screen.getByRole('button', { name: /Tarefa Única/i });
    fireEvent.click(singleBtn);

    expect(defaultProps.onSelectChoice).toHaveBeenCalledWith('single');
  });

  it('dispara onSelectChoice("recurrent") ao clicar no botão de Regra de Recorrência no footer', () => {
    render(<TaskCreateChoiceModal {...defaultProps} />);

    const recurrentBtn = screen.getByRole('button', { name: /Regra de Recorrência/i });
    fireEvent.click(recurrentBtn);

    expect(defaultProps.onSelectChoice).toHaveBeenCalledWith('recurrent');
  });

  it('dispara onClose ao clicar no botão de fechar ou cancelar', () => {
    render(<TaskCreateChoiceModal {...defaultProps} />);

    const cancelBtn = screen.getByText('Cancelar');
    fireEvent.click(cancelBtn);

    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});
