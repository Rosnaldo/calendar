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

describe('ClientsPage - ordenação', () => {
  beforeEach(() => {
    act(() => {
      useClientStore.setState({
        clients: [
          { id: 'c1', name: 'Bruno', createdAt: '2022-01-01T10:00:00-03:00' },
          { id: 'c2', name: 'Ana', createdAt: '2021-01-01T10:00:00-03:00' },
          { id: 'c3', name: 'Carla', createdAt: '2023-01-01T10:00:00-03:00' },
        ],
        clientSearchQuery: '',
      });
    });
  });

  const names = () =>
    [...document.querySelectorAll('#clients-table tbody tr td:first-child')].map((td) => td.textContent?.slice(2));

  it('mostra a data de cadastro e ordena pelos ícones de nome e de cadastro', () => {
    render(
      <AppProvider>
        <ClientsPage />
      </AppProvider>
    );
    expect(screen.getByText('01/01/2022')).toBeInTheDocument();
    expect(names()).toEqual(['Carla', 'Bruno', 'Ana']); // newest first

    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por nome' }));
    expect(names()).toEqual(['Ana', 'Bruno', 'Carla']);
    fireEvent.click(screen.getByRole('button', { name: /Ordenado de A a Z/ }));
    expect(names()).toEqual(['Carla', 'Bruno', 'Ana']);

    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por data de cadastro' }));
    fireEvent.click(screen.getByRole('button', { name: /Mais recentes primeiro/ }));
    expect(names()).toEqual(['Ana', 'Bruno', 'Carla']); // oldest first
  });
});
