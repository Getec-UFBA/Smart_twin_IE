// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: null as { id: string; email: string; role: string } | null,
  changeLanguage: vi.fn(),
}));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user, logout: vi.fn() }) }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'pt', changeLanguage: mocks.changeLanguage } }),
}));

import Layout from '../index';
import { ThemeContext } from '../../../contexts/ThemeContext';

it.each([
  ['visitante', null],
  ['quem entrou', { id: 'u', email: 'ana@exemplo.com', role: 'user' }],
])('%s troca idioma e tema direto no cabeçalho', (_name, user) => {
  mocks.user = user;
  mocks.changeLanguage.mockClear();
  const toggleTheme = vi.fn();
  render(
    <ThemeContext.Provider value={{ theme: 'light', toggleTheme }}>
      <MemoryRouter><Layout /></MemoryRouter>
    </ThemeContext.Provider>
  );
  const header = within(screen.getByRole('banner'));
  fireEvent.click(header.getByRole('checkbox', { name: 'navbar.dark_mode' }));
  expect(toggleTheme).toHaveBeenCalledTimes(1);
  fireEvent.click(header.getByText('EN'));
  expect(mocks.changeLanguage).toHaveBeenCalledWith('en');
});
