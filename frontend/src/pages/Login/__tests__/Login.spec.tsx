// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, login: mocks.login }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import Login from '../index';

const enter = () => {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/projetos" element={<p>lista de projetos</p>} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText('login.email'), { target: { value: 'ana@exemplo.com' } });
  fireEvent.change(screen.getByLabelText('login.password'), { target: { value: 'segredo1' } });
  fireEvent.click(screen.getByText('login.enter'));
};

describe('Login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('entra com os dados digitados e abre os projetos', async () => {
    mocks.login.mockResolvedValue(undefined);
    enter();
    expect(await screen.findByText('lista de projetos')).toBeInTheDocument();
    expect(mocks.login).toHaveBeenCalledWith({ email: 'ana@exemplo.com', password: 'segredo1' });
  });

  it('com senha errada, avisa, continua na página e permite tentar de novo', async () => {
    mocks.login.mockRejectedValue(new Error('auth/invalid-credential'));
    enter();
    expect(await screen.findByRole('alert')).toHaveTextContent('login.error_invalid_credentials');
    expect(screen.queryByText('lista de projetos')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('login.enter')).toBeEnabled());
  });

  it('não envia duas vezes enquanto espera a resposta', async () => {
    mocks.login.mockReturnValue(new Promise(() => {}));
    enter();
    expect(await screen.findByText('login.entering')).toBeDisabled();
  });
});
