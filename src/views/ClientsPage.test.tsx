import { render, screen, fireEvent, act } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import ClientsPage from './ClientsPage';
import { useClientStore } from '../store/useClientStore';
import { useSession } from '../lib/session';

beforeEach(() => useSession.setState({ loggedIn: true }));

describe('ClientsPage - Criação de Novo Cliente', () => {
  beforeEach(() => {
    localStorage.clear();
    act(() => {
      useClientStore.setState({
        clients: [
          {
            id: 'client-1',
            name: 'Cliente Existente',
            email: 'existente@teste.com',
            phone: '(11) 99999-0000',
          },
        ],
        clientSearchQuery: '',
      });
    });
  });

  it('deve exibir o cliente recém-criado na tabela imediatamente após o cadastro', () => {
    render(
      <AppProvider>
        <ClientsPage />
      </AppProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Novo Cliente/i }));

    const nameInput = screen.getByPlaceholderText(/ACME Corp/i);
    fireEvent.change(nameInput, { target: { value: 'Novo Cliente Teste' } });

    fireEvent.click(screen.getByRole('button', { name: /Cadastrar Cliente/i }));

    const table = document.querySelector('#clients-table');
    expect(table).toBeInTheDocument();
    expect(screen.getByText('Novo Cliente Teste')).toBeInTheDocument();
  });

  it('deve limpar o filtro de busca ao criar um novo cliente para que ele apareça na tabela', () => {
    render(
      <AppProvider>
        <ClientsPage />
      </AppProvider>
    );

    const searchInput = screen.getByPlaceholderText(/Filtrar clientes/i);
    fireEvent.change(searchInput, { target: { value: 'FiltroQueNaoCombina' } });
    expect(screen.getByText(/Nenhum cliente encontrado/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Novo Cliente/i }));

    const nameInput = screen.getByPlaceholderText(/ACME Corp/i);
    fireEvent.change(nameInput, { target: { value: 'Maria da Silva' } });

    fireEvent.click(screen.getByRole('button', { name: /Cadastrar Cliente/i }));

    expect(screen.getByText('Maria da Silva')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum cliente encontrado/i)).not.toBeInTheDocument();
  });

  it('esconde as ações de edição para visitantes', () => {
    useSession.setState({ loggedIn: false });
    render(
      <AppProvider>
        <ClientsPage />
      </AppProvider>
    );
    expect(screen.queryByRole('button', { name: /Novo Cliente/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Ações')).not.toBeInTheDocument();
  });
});
