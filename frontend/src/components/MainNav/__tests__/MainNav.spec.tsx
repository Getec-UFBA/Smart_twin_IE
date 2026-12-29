// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import MainNav from '../index';

it.each([
  ['/', 'sidebar.home'],
  ['/projetos/p1', 'sidebar.projects'],
  ['/biblioteca/p1', 'sidebar.library'],
  ['/usuarios', 'sidebar.users'],
])('em %s, mostra todas as áreas e destaca só a atual', (path, current) => {
  render(<MemoryRouter initialEntries={[path]}><MainNav /></MemoryRouter>);
  expect(screen.getAllByRole('link')).toHaveLength(4);
  expect(screen.getAllByRole('link', { current: 'page' }).map(link => link.textContent)).toEqual([current]);
});
