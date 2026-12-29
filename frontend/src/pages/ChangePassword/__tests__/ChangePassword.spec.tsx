// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { email: 'ana@exemplo.com' } as { email: string } | null },
  reauthenticate: vi.fn(),
  update: vi.fn(),
}));
vi.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
  reauthenticateWithCredential: mocks.reauthenticate,
  updatePassword: mocks.update,
}));
vi.mock('../../../config/firebase', () => ({ auth: mocks.auth }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u' } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import ChangePassword from '../index';

const field = (name: string) => screen.getByLabelText(`change_password.${name}_password_label`);
const change = (confirmation = 'nova123') => {
  render(<ChangePassword />);
  fireEvent.change(field('old'), { target: { value: 'antiga1' } });
  fireEvent.change(field('new'), { target: { value: 'nova123' } });
  fireEvent.change(field('confirm'), { target: { value: confirmation } });
  fireEvent.click(screen.getByText('change_password.submit_button'));
};

describe('Trocar senha', () => {
  const currentUser = { email: 'ana@exemplo.com' };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.currentUser = currentUser;
    mocks.reauthenticate.mockResolvedValue(undefined);
    mocks.update.mockResolvedValue(undefined);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('confere a senha atual, troca pela nova e limpa os campos', async () => {
    change();
    expect(await screen.findByRole('status')).toHaveTextContent('change_password.success_message');
    expect(mocks.reauthenticate).toHaveBeenCalledWith(currentUser, { email: 'ana@exemplo.com', password: 'antiga1' });
    expect(mocks.update).toHaveBeenCalledWith(currentUser, 'nova123');
    for (const name of ['old', 'new', 'confirm']) expect(field(name)).toHaveValue('');
  });

  it('não troca se a confirmação for diferente', () => {
    change('outra123');
    expect(screen.getByRole('alert')).toHaveTextContent('change_password.error_mismatch');
    expect(mocks.reauthenticate).not.toHaveBeenCalled();
  });

  it.each(['auth/wrong-password', 'auth/invalid-credential'])('não troca se a senha atual estiver errada (%s)', async code => {
    mocks.reauthenticate.mockRejectedValue({ code });
    change();
    expect(await screen.findByRole('alert')).toHaveTextContent('A senha atual está incorreta.');
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('avisa se a sessão tiver acabado', () => {
    mocks.auth.currentUser = null;
    change();
    expect(screen.getByRole('alert')).toHaveTextContent('Usuário não autenticado.');
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
