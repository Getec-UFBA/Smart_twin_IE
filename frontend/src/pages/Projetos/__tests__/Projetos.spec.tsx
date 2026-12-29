// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ role: 'admin', get: vi.fn(), t: (key: string, options?: { count?: number }) => (options?.count === undefined ? key : `${key}:${options.count}`) }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', role: mocks.role } }) }));
vi.mock('../../../services/api', () => ({ default: { get: mocks.get } }));
vi.mock('../../../config/firebase', () => ({ storage: {} }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mocks.t }) }));

import Projetos from '../index';

const modules = { maintenance: false, progress: false, security: false };
const inspection = (inspectionDate: string, statuses: string[] = []) => ({ inspectionDate, images: [{ detections: statuses.map(status => ({ status })) }] });
const open = async () => {
  render(<MemoryRouter><Projetos /></MemoryRouter>);
  await screen.findByText('Antigo');
};

describe('Projetos com IA', () => {
  beforeEach(() => {
    mocks.role = 'admin';
    mocks.get.mockResolvedValue({ data: [
      { id: 'a', name: 'Antigo', modules, inspections: [inspection('2020-01-01')] },
      { id: 'b', name: 'Recente', modules: { ...modules, maintenance: true }, inspections: [inspection('2024-01-01', ['pending', 'resolved', 'pending']), inspection('2999-01-01')] },
      { id: 'c', name: 'Só na biblioteca', modules, onlyLibrary: true },
    ] });
  });

  it('mostra primeiro o inspecionado há menos tempo, sem os da Biblioteca', async () => {
    await open();
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/projetos/b', '/projetos/a']);
    expect(screen.getByText('projects.pending:2')).toBeInTheDocument();
  });

  it('filtra por módulo', async () => {
    await open();
    fireEvent.click(screen.getByText('projects.maintenance', { selector: 'button' }));
    expect(screen.queryByText('Antigo')).not.toBeInTheDocument();
    expect(screen.getByText('Recente')).toBeInTheDocument();
  });

  it('só administrador vê o botão de excluir', async () => {
    mocks.role = 'user';
    await open();
    expect(screen.queryByLabelText('projects.delete_label')).not.toBeInTheDocument();
  });
});
