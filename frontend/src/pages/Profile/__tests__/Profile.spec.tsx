// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ put: vi.fn(), updateUser: vi.fn() }));
vi.mock('../../../services/api', () => ({ default: { put: mocks.put } }));
vi.mock('../../../config/firebase', () => ({ storage: {} }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('../../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u', name: 'Ana', company: 'GETEC', email: 'ana@exemplo.com', role: 'user' }, updateUser: mocks.updateUser }),
}));

import Profile from '../index';

describe('Perfil', () => {
  it('abre preenchido e salva a alteração', async () => {
    mocks.put.mockResolvedValue({ data: { id: 'u', name: 'Ana Souza' } });
    render(<MemoryRouter><Profile /></MemoryRouter>);
    expect(screen.getByLabelText('profile.company_label')).toHaveValue('GETEC');
    fireEvent.change(screen.getByLabelText('profile.full_name'), { target: { value: 'Ana Souza' } });
    fireEvent.click(screen.getByText('profile.save_button'));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ id: 'u', name: 'Ana Souza' }));
    expect(mocks.put).toHaveBeenCalledWith('/profile/me', { name: 'Ana Souza', company: 'GETEC', bio: '' });
  });
});
