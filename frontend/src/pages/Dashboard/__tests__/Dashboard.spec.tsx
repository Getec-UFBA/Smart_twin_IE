import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const get = vi.hoisted(() => vi.fn());
vi.mock('../../../services/api', () => ({ default: { get } }));
const t = vi.hoisted(() => (key: string) => key);
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t }) }));

import Dashboard from '../index';

it('carrega o projeto pela API autenticada, mesmo sem módulos definidos', async () => {
  get.mockResolvedValue({ data: { id: 'p1', name: 'Escola', address: 'Rua A' } });
  render(<MemoryRouter initialEntries={['/projetos/p1']}><Routes><Route path="/projetos/:id" element={<Dashboard />} /></Routes></MemoryRouter>);
  expect(await screen.findByText(/Escola/)).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith('/projects/p1');
});
