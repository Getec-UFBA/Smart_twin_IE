// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  currentUser: null as { id: string; role?: string } | null,
  signUpAuth: { name: 'cadastro' },
  create: vi.fn(),
  signOut: vi.fn(),
  post: vi.fn(),
  deleteAccount: vi.fn(),
}));

vi.mock('firebase/auth', () => ({ createUserWithEmailAndPassword: mocks.create, signOut: mocks.signOut }));
vi.mock('../../../config/firebase', () => ({ getSignUpAuth: () => mocks.signUpAuth }));
vi.mock('../../../services/api', () => ({ default: { post: mocks.post } }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.currentUser }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import RegisterUser from '../index';

const submit = () => {
  const { container } = render(
    <MemoryRouter initialEntries={['/register-user']}>
      <Routes>
        <Route path="/register-user" element={<RegisterUser />} />
        <Route path="/usuarios" element={<p>lista de usuários</p>} />
        <Route path="/login" element={<p>tela de login</p>} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.change(container.querySelector('input[type="email"]')!, { target: { value: 'Nova@Exemplo.com' } });
  fireEvent.submit(container.querySelector('form')!);
};

describe('Cadastro de usuário', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.currentUser = null;
    mocks.create.mockResolvedValue({ user: { getIdToken: async () => 'token-novo', delete: mocks.deleteAccount } });
    mocks.post.mockResolvedValue({});
    vi.spyOn(window, 'alert').mockImplementation(() => {});
  });

  it('admin cadastra alguém sem perder a própria sessão', async () => {
    mocks.currentUser = { id: 'chefe', role: 'admin' };
    submit();
    expect(await screen.findByText('lista de usuários')).toBeInTheDocument();
    expect(mocks.create).toHaveBeenCalledWith(mocks.signUpAuth, 'nova@exemplo.com', '');
    expect(mocks.post.mock.calls[0][2]).toEqual({ headers: { Authorization: 'Bearer token-novo' } });
    expect(mocks.signOut.mock.calls).toEqual([[mocks.signUpAuth]]);
  });

  it('visitante vai para o login', async () => {
    submit();
    expect(await screen.findByText('tela de login')).toBeInTheDocument();
  });

  it('desfaz a conta se a API recusar', async () => {
    mocks.post.mockRejectedValue({ response: { data: { message: 'Recusado' } } });
    submit();
    expect(await screen.findByText('Recusado')).toBeInTheDocument();
    await waitFor(() => expect(mocks.deleteAccount).toHaveBeenCalled());
  });
});
