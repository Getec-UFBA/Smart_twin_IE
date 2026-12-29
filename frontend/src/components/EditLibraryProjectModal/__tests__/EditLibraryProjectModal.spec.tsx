// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock('../../../services/api', () => ({ default: api }));
vi.mock('../../../config/firebase', () => ({ storage: {} }));

import EditLibraryProjectModal from '../index';
import type { IProject } from '../../../models/IProject';

const project = { id: 'p1', name: 'Escola', address: 'Rua A', type: 'Edifício', responsible: 'Ana' } as IProject;

describe('Edição da edificação', () => {
  it('abre com os dados atuais e descarta o que não foi salvo ao reabrir', async () => {
    const modal = (show: boolean) => <EditLibraryProjectModal show={show} onHide={vi.fn()} project={project} onSuccess={vi.fn()} />;
    const { rerender } = render(modal(true));
    fireEvent.change(screen.getByDisplayValue('Escola'), { target: { value: 'Rascunho' } });
    rerender(modal(false));
    await waitFor(() => expect(screen.queryByDisplayValue('Rascunho')).not.toBeInTheDocument());
    rerender(modal(true));
    expect(await screen.findByDisplayValue('Escola')).toBeInTheDocument();
  });

  it('salva as alterações e fecha', async () => {
    const [onHide, onSuccess] = [vi.fn(), vi.fn()];
    api.put.mockResolvedValue({ data: { ...project, name: 'Nova' } });
    render(<EditLibraryProjectModal show onHide={onHide} project={project} onSuccess={onSuccess} />);
    fireEvent.change(screen.getByDisplayValue('Escola'), { target: { value: 'Nova' } });
    fireEvent.click(screen.getByText('Salvar Alterações'));
    await waitFor(() => expect(onHide).toHaveBeenCalled());
    expect(api.put).toHaveBeenCalledWith('/projects/p1', expect.objectContaining({ name: 'Nova', address: 'Rua A' }));
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ name: 'Nova' }));
  });
});
