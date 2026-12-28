import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('../../../services/api', () => ({ default: api }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', role: 'user' } }) }));
const t = vi.hoisted(() => (key: string, opts?: any) => (opts?.value ? `${key}:${opts.value}` : key));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t }) }));

import ProjectView from '../index';

const project = {
  id: 'p1', name: 'Escola', address: 'Rua do projeto', modules: {},
  inspections: [{ id: 'i1', inspectionObjective: 'Telhado', inspectionDate: '2020-01-01', inspectionType: 'Preventiva', inspectionResponsible: 'Ana', images: [], reportInfo: { observer: 'Bia' } }],
};

const openInspection = async () => {
  render(<MemoryRouter initialEntries={['/p/p1']}><Routes><Route path="/p/:id" element={<ProjectView />} /></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByText('Telhado'));
};

describe('ProjectView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: project });
  });

  it('avisa quais fotos falharam e as mantém selecionadas para nova tentativa', async () => {
    api.post.mockImplementation(async (_url: string, form: FormData) => {
      if ((form.get('images') as File).name === 'ruim.jpg') throw new Error('falhou');
      return { data: {} };
    });
    await openInspection();
    fireEvent.click(await screen.findByText('project_view.process_new_data'));
    const files = ['boa.jpg', 'ruim.jpg'].map(name => new File(['x'], name));
    fireEvent.change(document.getElementById('fileInput')!, { target: { files } });
    fireEvent.click(screen.getByText('project_view.modal_start_process'));

    expect(await screen.findByText('project_view.upload_failed_title', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getAllByText(/ruim\.jpg/)).toHaveLength(2);
    expect(screen.queryByText(/boa\.jpg/)).not.toBeInTheDocument();
  });

  it('edita os dados do laudo da inspeção', async () => {
    api.put.mockResolvedValue({ data: project });
    await openInspection();
    fireEvent.click(await screen.findByRole('button', { name: /report_fields.title/ }));
    expect(await screen.findByLabelText('report_fields.observer')).toHaveValue('Bia');
    expect(screen.getByLabelText('report_fields.address')).toHaveAttribute('placeholder', 'report_fields.from_project:Rua do projeto');

    fireEvent.change(screen.getByLabelText('report_fields.unit_contact'), { target: { value: '0000' } });
    fireEvent.click(screen.getByText('report_fields.save'));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/projects/p1/inspections/i1', { reportInfo: { observer: 'Bia', unitContact: '0000' } }));
  });
});
