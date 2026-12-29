// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ role: 'admin', get: vi.fn(), patch: vi.fn() }));

vi.mock('../../../services/api', () => ({ default: { get: mocks.get, patch: mocks.patch }, isAxiosError: () => true }));
vi.mock('../../../config/firebase', () => ({ db: {} }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'eu', role: mocks.role } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, fallback?: string) => fallback || key }) }));

import AdminDashboard from '../index';

const openProfile = async (name: string) => {
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
  fireEvent.click(await screen.findByText(name));
  await screen.findByText('Fechar');
};

describe('Painel de usuários', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = 'admin';
    mocks.get.mockResolvedValue({
      data: [
        { id: 'eu', name: 'Chefe', email: 'chefe@exemplo.com', role: 'admin' },
        { id: 'u2', name: 'Membro', email: 'membro@exemplo.com', role: 'user' },
      ],
    });
  });

  it('sai do estado de carregamento quando a API responde', async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await screen.findByText('Membro')).toBeInTheDocument();
    expect(screen.queryByText('Carregando usuários...')).not.toBeInTheDocument();
  });

  it('admin promove um membro depois de confirmar', async () => {
    mocks.patch.mockResolvedValue({ data: {} });
    await openProfile('Membro');
    fireEvent.click(screen.getByText('Tornar administrador'));
    expect(mocks.patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Confirmar'));

    await waitFor(() => expect(screen.getByText('Remover administrador')).toBeInTheDocument());
    expect(mocks.patch).toHaveBeenCalledWith('/users/u2/role', { role: 'admin' });
  });

  it('mostra o erro da API', async () => {
    mocks.patch.mockRejectedValue({ response: { data: { message: 'Sem permissão' } } });
    await openProfile('Membro');
    fireEvent.click(screen.getByText('Tornar administrador'));
    fireEvent.click(screen.getByText('Confirmar'));
    expect(await screen.findByText('Sem permissão')).toBeInTheDocument();
  });

  it('não oferece a ação a membros nem para o próprio perfil', async () => {
    await openProfile('Chefe');
    expect(screen.queryByText('Remover administrador')).not.toBeInTheDocument();
  });

  it('membro não vê a ação', async () => {
    mocks.role = 'user';
    await openProfile('Membro');
    expect(screen.queryByText('Tornar administrador')).not.toBeInTheDocument();
  });
});
