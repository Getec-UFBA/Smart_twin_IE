// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('firebase/auth', () => ({ sendPasswordResetEmail: mocks.send }));
vi.mock('../../../config/firebase', () => ({ auth: 'auth' }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import ForgotPassword from '../index';

const request = () => {
  render(<MemoryRouter><ForgotPassword /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('forgot_password.email_label'), { target: { value: 'ana@exemplo.com' } });
  fireEvent.click(screen.getByText('forgot_password.send'));
};

describe('Esqueci a senha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('pede o link e mostra para qual e-mail ele foi', async () => {
    mocks.send.mockResolvedValue(undefined);
    request();
    expect(await screen.findByText('forgot_password.sent_title')).toBeInTheDocument();
    expect(screen.getByText('ana@exemplo.com')).toBeInTheDocument();
    expect(mocks.send).toHaveBeenCalledWith('auth', 'ana@exemplo.com');
  });

  it.each([
    ['auth/user-not-found', 'forgot_password.error_email_not_found'],
    ['auth/network-request-failed', 'Erro ao enviar e-mail de recuperação'],
  ])('se der %s, avisa e mantém o formulário', async (code, message) => {
    mocks.send.mockRejectedValue({ code });
    request();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('forgot_password.email_label')).toHaveValue('ana@exemplo.com');
  });
});
