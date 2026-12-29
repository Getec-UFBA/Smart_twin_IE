// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock('../../../services/api', () => ({ default: api }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', role: 'user' } }) }));
const t = vi.hoisted(() => (key: string, opts?: { value?: string; resolved?: number; total?: number }) => (opts?.value ? `${key}:${opts.value}` : opts?.total ? `${key}:${opts.resolved}/${opts.total}` : key));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t }) }));

const uploadTask = vi.hoisted(() => ({ on: vi.fn(), cancel: vi.fn() }));
vi.mock('../../../config/firebase', () => ({ storage: {} }));
vi.mock('firebase/storage', () => ({ ref: (_storage: unknown, path: string) => path, uploadBytesResumable: vi.fn(() => uploadTask) }));
import { uploadBytesResumable } from 'firebase/storage';

import ProjectView from '../index';

const project = {
  id: 'p1', name: 'Escola', address: 'Rua do projeto', modules: {},
  inspections: [{ id: 'i1', inspectionObjective: 'Telhado', inspectionDate: '2020-01-01', inspectionType: 'Preventiva', inspectionResponsible: 'Ana', images: [], reportInfo: { observer: 'Bia' } }],
};

const openInspection = async () => {
  render(<MemoryRouter initialEntries={['/p/p1']}><Routes><Route path="/p/:id" element={<ProjectView />} /></Routes></MemoryRouter>);
  fireEvent.click((await screen.findAllByText('Telhado'))[0]);
};

describe('ProjectView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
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

  it('mostra na abertura as pendências por tipo', async () => {
    const image = { url: 'a.jpg', detections: [{ id: '1', class_name: 'Fissura' }, { id: '2', class_name: 'Fissura' }, { id: '3', class_name: 'Mofo', status: 'resolved' }] };
    api.get.mockResolvedValue({ data: { ...project, inspections: [{ ...project.inspections[0], images: [image] }] } });
    render(<MemoryRouter initialEntries={['/p/p1']}><Routes><Route path="/p/:id" element={<ProjectView />} /></Routes></MemoryRouter>);
    expect((await screen.findByText('Fissura')).closest('li')).toHaveTextContent('2');
    expect(screen.queryByText('Mofo')).not.toBeInTheDocument();
  });

  it('atualiza a inspeção aberta quando uma anomalia é resolvida na manutenção', async () => {
    const withStatus = (status: string) => ({ ...project, inspections: [{ ...project.inspections[0], images: [{ url: 'a.jpg', detections: [{ id: 'd1', class_name: 'Fissura', status }] }] }] });
    api.get.mockResolvedValueOnce({ data: withStatus('resolved') }).mockResolvedValue({ data: withStatus('pending') });
    api.patch.mockResolvedValue({ data: {} });
    await openInspection();
    expect(screen.getByText('project_view.resolved_of:1/1')).toBeInTheDocument();
    fireEvent.click(screen.getByText('project_view.maintenance'));
    fireEvent.click(await screen.findByText(/btn_reopen/));
    expect(await screen.findByText('project_view.resolved_of:0/1')).toBeInTheDocument();
  });

  it('mantém a inspeção aberta, com os dados novos, depois de resolver anomalias ou editar', async () => {
    const updated = { ...project, inspections: [{ ...project.inspections[0], inspectionResponsible: 'Carla' }] };
    api.put.mockResolvedValue({ data: updated });
    await openInspection();
    expect(screen.getByText('Ana')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /report_fields.title/ }));
    fireEvent.click(await screen.findByText('report_fields.save'));
    expect(await screen.findByText('Carla')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  });

  it('trocar de foto volta ao tamanho original e Esc fecha', async () => {
    const images = [{ url: 'a.jpg', originalName: 'a.jpg' }, { url: 'b.jpg', originalName: 'b.jpg' }];
    api.get.mockResolvedValue({ data: { ...project, inspections: [{ ...project.inspections[0], images }] } });
    await openInspection();
    fireEvent.click((await screen.findByText('a.jpg')).closest('button')!);
    const photo = () => screen.getByAltText('Fullscreen');
    await waitFor(() => expect(photo()).toHaveAttribute('src', 'a.jpg'));
    fireEvent.click(screen.getByTitle('project_view.zoom_in'));
    expect(photo().style.transform).toContain('scale(1.5)');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(photo()).toHaveAttribute('src', 'b.jpg');
    expect(photo().style.transform).toContain('scale(1)');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(photo()).toHaveAttribute('src', 'a.jpg');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByAltText('Fullscreen')).not.toBeInTheDocument());
  });

  describe('ortomosaico', () => {
    const withJob = (extra: object) => ({ ...project, inspections: [{ ...project.inspections[0], ...extra }] });
    const send = async (name: string) => {
      await openInspection();
      fireEvent.click(await screen.findByText('project_view.process_new_data'));
      fireEvent.click(screen.getByText('project_view.modal_p_type_ortho'));
      fireEvent.change(document.getElementById('fileInput')!, { target: { files: [new File(['x'], name)] } });
      fireEvent.click(screen.getByText('project_view.modal_start_process'));
    };

    it('envia direto ao Storage e acompanha na inspeção', async () => {
      uploadTask.on.mockImplementation((_event, _progress, _error, complete) => complete());
      const job = { id: 'j', originalName: 'voo.TIF', startedAt: '', status: 'parte 40 de 210', progress: 21 };
      api.post.mockResolvedValue({ data: withJob({ orthoJob: job }) });
      await send('voo.TIF');

      expect(await screen.findByText('parte 40 de 210')).toBeInTheDocument();
      const path = vi.mocked(uploadBytesResumable).mock.calls[0][0];
      expect(path).toMatch(/^projects\/p1\/inspections\/i1\/ortho\/entrada-[0-9a-f-]{36}\.tif$/);
      expect(api.post).toHaveBeenCalledWith('/projects/process-ortho', { projectId: 'p1', inspectionId: 'i1', storagePath: path, originalName: 'voo.TIF' });
      expect(screen.queryByText('project_view.modal_cancel_process')).not.toBeInTheDocument();

      api.get.mockResolvedValue({ data: withJob({ orthoJob: null, orthoResults: [{ url: 'a.tif', previewUrl: 'a.jpg', detections: [], originalName: 'voo.TIF' }] }) });
      expect(await screen.findByText('project_view.download_tiff', {}, { timeout: 7000 })).toBeInTheDocument();
      expect(screen.queryByText('parte 40 de 210')).not.toBeInTheDocument();
    }, 10000);

    it('recusa outro tipo de arquivo antes de enviar', async () => {
      const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
      await send('planta.pdf');
      await waitFor(() => expect(alert).toHaveBeenCalledWith('project_view.ortho_wrong_type'));
      expect(uploadBytesResumable).not.toHaveBeenCalled();
    });

    it('mostra o motivo quando a análise falha', async () => {
      api.get.mockResolvedValue({ data: withJob({ orthoError: 'O ortomosaico precisa ser colorido.' }) });
      await openInspection();
      expect(await screen.findByText(/precisa ser colorido/)).toBeInTheDocument();
    });
  });
});
