// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ auth: { user: null as { id: string; name?: string } | null, loading: false }, get: vi.fn(), t: (key: string) => key }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('../../../services/api', () => ({ default: { get: mocks.get } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mocks.t }) }));

import Home from '../index';
import { summarize } from '../summary';
import type { IProject } from '../../../models/IProject';

const inspection = (id: string, inspectionDate: string, extra = {}) => ({ id, inspectionObjective: id, inspectionDate, images: [], ...extra });
const detections = (...statuses: Array<string | undefined>) => [{ url: '', detections: statuses.map(status => ({ status })) }];
const projects = [
  { id: 'a', name: 'Escola A', inspections: [
    inspection('antiga', '2026-01-10', { images: detections('pending', 'resolved', undefined) }),
    inspection('hoje', '2026-05-01'),
    inspection('futura', '2026-06-01'),
    inspection('da-biblioteca', '2026-04-01', { isPast: true, images: detections('pending') }),
  ] },
  { id: 'b', name: 'Escola B', inspections: [
    inspection('recente', '2026-04-20', { images: detections('pending'), orthoResults: detections('pending', 'pending') }),
  ] },
  { id: 'c', name: 'Só guardada', onlyLibrary: true, inspections: [inspection('x', '2026-07-01', { images: detections('pending') })] },
] as unknown as IProject[];

describe('Resumo da página inicial', () => {
  const summary = summarize(projects, '2026-05-01');

  it('conta anomalias pendentes por projeto, inclusive em ortomosaicos, sem a Biblioteca', () => {
    expect(summary.pendingTotal).toBe(5);
    expect(summary.anomalyTotal).toBe(6);
    expect(summary.pendingByProject.map(p => [p.id, p.pending])).toEqual([['b', 3], ['a', 2]]);
    expect([summary.projectCount, summary.libraryCount]).toEqual([2, 3]);
  });

  it('separa próximas e últimas inspeções na ordem certa', () => {
    expect(summary.upcoming.map(i => i.inspection.id)).toEqual(['hoje', 'futura']);
    expect(summary.recent.map(i => i.inspection.id)).toEqual(['recente', 'antiga']);
  });

  it('aceita projetos sem inspeções', () => {
    expect(summarize([{ id: 'z', name: 'Z' } as IProject], '2026-05-01').pendingTotal).toBe(0);
  });
});

describe('Home', () => {
  const open = () => render(<MemoryRouter><Home /></MemoryRouter>);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth = { user: null, loading: false };
  });

  it('visitante vê a apresentação e nada é buscado na API', () => {
    open();
    const links = screen.getAllByText('home.cta_button_guest');
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/login', '/login']);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('escolher um recurso na apresentação troca a imagem', () => {
    open();
    expect(screen.getByAltText('home.feature_ia_alt')).toBeInTheDocument();
    const button = screen.getByText('home.feature_twins_title').closest('button')!;
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByAltText('home.feature_ia_alt')).not.toBeInTheDocument();
  });

  it('o recurso de ortomosaicos mostra as anomalias com nome', () => {
    open();
    expect(screen.queryByText('home.mark_hatch')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('home.feature_ortho_title'));
    expect(screen.getByText('home.mark_hatch')).toBeInTheDocument();
  });

  it('quem entrou vê o painel com link para o projeto', async () => {
    mocks.auth = { user: { id: 'u', name: 'Ana Souza' }, loading: false };
    mocks.get.mockResolvedValue({ data: projects });
    open();
    expect((await screen.findByText('antiga')).closest('a')).toHaveAttribute('href', '/projetos/a');
    expect(screen.queryByText('home.cta_button_guest')).not.toBeInTheDocument();
    // As marcações são de um prédio de exemplo: aqui pareceriam dos projetos da pessoa
    expect(document.querySelector('.ortho-marks')).toBeNull();
  });

  it('se a API falhar, avisa e permite tentar de novo', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.auth = { user: { id: 'u' }, loading: false };
    mocks.get.mockRejectedValueOnce(new Error('fora do ar')).mockResolvedValueOnce({ data: [] });
    open();
    fireEvent.click(await screen.findByText('home.retry'));
    expect(await screen.findByText('home.pending_empty')).toBeInTheDocument();
    log.mockRestore();
  });
});
