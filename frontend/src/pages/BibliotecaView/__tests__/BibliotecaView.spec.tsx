// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  role: 'admin',
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  upload: vi.fn(),
}));
vi.mock('../../../services/api', () => ({ default: mocks.api }));
vi.mock('../../../config/firebase', () => ({ storage: {} }));
vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path: string) => path,
  uploadBytes: mocks.upload,
  getDownloadURL: async (path: string) => `https://arquivos/${path}`,
}));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u', name: 'Ana', role: mocks.role } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

import BibliotecaView from '../index';

const image = (name: string) => ({
  url: `https://arquivos/o/projects%2Fp1%2Finspections%2Fi1%2Fimages%2F${name}?alt=media`,
  originalName: name,
  size: 2048,
});
const saved = {
  id: 'i1', inspectionObjective: 'Vistoria antiga', inspectionType: 'Visual', inspectionDate: '2026-05-10',
  inspectionResponsible: 'Ana', isPast: true, images: [image('norte.jpg'), image('sul.jpg')],
};
const fromAi = {
  id: 'i2', inspectionObjective: 'Voo com IA', inspectionType: 'Visual', inspectionDate: '2026-01-20',
  inspectionResponsible: 'Bia', images: [image('leste.jpg')],
  orthoResults: [{ url: 'https://arquivos/orto.tif', originalName: 'orto.tif' }],
};
const file = (id: string, name: string) => ({ id, name, url: `https://arquivos/${name}`, uploadedAt: '01/02/2026' });
const project = {
  id: 'p1', name: 'Escola', address: 'Rua A', type: 'Edifício', responsible: 'Ana',
  bimModelUrl: 'https://arquivos/principal.ifc',
  inspections: [fromAi, saved],
  cadFiles: [file('c1', 'planta.dwg')],
  bimFiles: [file('b1', 'modelo.ifc')],
  extraFiles: [file('e1', 'alvara.pdf')],
  photogrammetryProducts: [{ id: 'l1', title: 'Voo de maio', date: '2026-05-10', responsible: 'Ana', files: [file('f1', 'nuvem.las')] }],
};

const open = async () => {
  render(
    <MemoryRouter initialEntries={['/biblioteca/p1']}>
      <Routes><Route path="/biblioteca/:id" element={<BibliotecaView />} /></Routes>
    </MemoryRouter>
  );
  await screen.findByRole('heading', { level: 1, name: 'Escola' });
};
const openInspection = (title: string) =>
  fireEvent.click([...document.querySelectorAll('.past-insp-pill')].find(pill => pill.textContent!.includes(title))!);
const openTab = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const send = (input: Element, ...names: string[]) =>
  fireEvent.change(input, { target: { files: names.map(name => new File(['x'], name, { type: 'image/jpeg' })) } });
const photoInput = () => document.querySelector('.bib-upload-dropzone input[type="file"]')!;
const shownPhotos = () => [...document.querySelectorAll('.card-filename')].map(name => name.textContent);
const confirmDelete = async () => {
  const dialog = await screen.findByRole('dialog');
  expect(mocks.api.delete).not.toHaveBeenCalled();
  fireEvent.click(dialog.querySelector('.modal-footer .btn-danger')!);
  await waitFor(() => expect(mocks.api.delete).toHaveBeenCalled());
};

describe('Edificação da Biblioteca', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = 'admin';
    mocks.api.get.mockResolvedValue({ data: project });
    mocks.api.post.mockResolvedValue({ data: {} });
    mocks.api.delete.mockResolvedValue({});
    mocks.upload.mockImplementation(async (path: string) => ({ ref: path }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(window, 'alert').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('avisa quando a edificação não existe', async () => {
    mocks.api.get.mockRejectedValue(new Error('404'));
    render(
      <MemoryRouter initialEntries={['/biblioteca/x']}>
        <Routes><Route path="/biblioteca/:id" element={<BibliotecaView />} /></Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Edificação não encontrada na Biblioteca.')).toBeInTheDocument();
  });

  describe('inspeções', () => {
    it('lista da mais recente para a mais antiga e busca fotos pelo nome', async () => {
      await open();
      expect([...document.querySelectorAll('.pill-title')].map(title => title.textContent)).toEqual(['Vistoria antiga', 'Voo com IA']);
      openInspection('Vistoria antiga');
      expect(shownPhotos()).toEqual(['norte.jpg', 'sul.jpg']);
      fireEvent.change(screen.getByPlaceholderText('Buscar fotos por nome...'), { target: { value: 'SUL' } });
      expect(shownPhotos()).toEqual(['sul.jpg']);
    });

    it('a que veio da IA é só para consulta, até para admin', async () => {
      await open();
      openInspection('Voo com IA');
      expect(screen.getByText('library.ai_notice_title')).toBeInTheDocument();
      expect(photoInput()).toBeNull();
      expect(screen.queryByText('Excluir Inspeção')).not.toBeInTheDocument();
      expect(document.querySelector('.bib-images-grid .btn-outline-danger')).toBeNull();
    });

    it('a nova fica guardada na Biblioteca, sem passar pela IA', async () => {
      mocks.api.post.mockResolvedValue({ data: { ...saved, id: 'i3', inspectionObjective: 'Vistoria nova', images: [] } });
      await open();
      fireEvent.click(screen.getByText('Nova Inspeção'));
      fireEvent.change(await screen.findByPlaceholderText(/Inspeção Cadastral 2021/), { target: { value: ' Vistoria nova ' } });
      fireEvent.change(document.querySelector('.modal input[type="date"]')!, { target: { value: '2026-06-01' } });
      fireEvent.click(screen.getByText('Criar Inspeção'));
      expect(await screen.findByRole('heading', { name: 'Vistoria nova' })).toBeInTheDocument();
      expect(mocks.api.post).toHaveBeenCalledWith('/projects/p1/inspections', expect.objectContaining({
        inspectionObjective: 'Vistoria nova', inspectionDate: '2026-06-01', inspectionResponsible: 'Ana', isPast: true,
      }));
    });

    it('mostra o motivo quando a API recusa a nova inspeção', async () => {
      mocks.api.post.mockRejectedValue({ response: { data: { error: 'Data no futuro.' } } });
      await open();
      fireEvent.click(screen.getByText('Nova Inspeção'));
      fireEvent.change(await screen.findByPlaceholderText(/Inspeção Cadastral 2021/), { target: { value: 'Vistoria' } });
      fireEvent.change(document.querySelector('.modal input[type="date"]')!, { target: { value: '2026-06-01' } });
      fireEvent.click(screen.getByText('Criar Inspeção'));
      await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Data no futuro.'));
    });

    it.each(['Cadastral', 'Histórica', 'Preventiva'])('a edição mostra o tipo salvo: %s', async type => {
      mocks.api.get.mockResolvedValue({ data: { ...project, inspections: [{ ...saved, inspectionType: type }] } });
      await open();
      fireEvent.click(screen.getByText('Editar Inspeção'));
      expect((await screen.findByRole('dialog')).querySelector('select')).toHaveValue(type);
    });

    it('a edição abre preenchida e atualiza a página', async () => {
      const updated = { ...saved, inspectionObjective: 'Vistoria revisada' };
      mocks.api.put.mockResolvedValue({ data: { ...project, inspections: [fromAi, updated] } });
      await open();
      openInspection('Vistoria antiga');
      fireEvent.click(screen.getByText('Editar Inspeção'));
      fireEvent.change(await screen.findByDisplayValue('Vistoria antiga'), { target: { value: 'Vistoria revisada' } });
      fireEvent.click(screen.getByText('Salvar Alterações'));
      expect(await screen.findByRole('heading', { name: 'Vistoria revisada' })).toBeInTheDocument();
      expect(mocks.api.put).toHaveBeenCalledWith('/projects/p1/inspections/i1', expect.objectContaining({
        inspectionObjective: 'Vistoria revisada', inspectionDate: '2026-05-10', inspectionResponsible: 'Ana',
      }));
    });
  });

  describe('fotos', () => {
    it('salva as que subiram e diz quais falharam', async () => {
      mocks.upload.mockImplementationOnce(async (path: string) => ({ ref: path })).mockRejectedValueOnce(new Error('rede'));
      await open();
      openInspection('Vistoria antiga');
      send(photoInput(), 'boa.jpg', 'ruim.jpg');
      await waitFor(() => expect(window.alert).toHaveBeenCalled());
      expect(mocks.api.post).toHaveBeenCalledWith('/projects/p1/inspections/i1/images', {
        images: [expect.objectContaining({ originalName: 'boa.jpg', url: expect.stringContaining('projects/p1/inspections/i1/images/') })],
      });
      const message = vi.mocked(window.alert).mock.calls[0][0];
      expect(message).toContain('1 de 2');
      expect(message).toContain('ruim.jpg');
      expect(message).not.toContain('boa.jpg');
    });

    it('se a API não registrar, avisa que nenhuma foi salva', async () => {
      mocks.api.post.mockRejectedValue(new Error('fora do ar'));
      await open();
      openInspection('Vistoria antiga');
      send(photoInput(), 'a.jpg', 'b.jpg');
      await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('2 de 2')));
    });

    it('recusa arquivos que não são imagem', async () => {
      await open();
      openInspection('Vistoria antiga');
      fireEvent.change(photoInput(), { target: { files: [new File(['x'], 'lista.pdf', { type: 'application/pdf' })] } });
      expect(window.alert).toHaveBeenCalledWith('Selecione arquivos de imagem válidos.');
      expect(mocks.upload).not.toHaveBeenCalled();
    });

    it('amplia e passa para a próxima', async () => {
      await open();
      openInspection('Vistoria antiga');
      fireEvent.click(document.querySelector('.card-image-box')!);
      expect(screen.getByText('1 de 2 fotos')).toBeInTheDocument();
      fireEvent.click(document.querySelector('.nav-arrow.right')!);
      expect(screen.getByText('2 de 2 fotos')).toBeInTheDocument();
      expect(document.querySelector('.nav-arrow.right')).toBeNull();
    });

    it('admin exclui a foto escolhida, pelo nome do arquivo no Storage', async () => {
      await open();
      openInspection('Vistoria antiga');
      fireEvent.click(document.querySelectorAll('.bib-images-grid .btn-outline-danger')[1]);
      await confirmDelete();
      expect(mocks.api.delete).toHaveBeenCalledWith('/projects/p1/inspections/i1/images/sul.jpg');
    });
  });

  describe('arquivos', () => {
    it.each([
      ['CAD', /Projetos CAD/, 'Adicionar Arquivo CAD', 'cad'],
      ['BIM', /Projetos BIM/, 'Adicionar Modelo BIM', 'bim'],
      ['extras', /Documentos extra/, 'Adicionar Documento Extra', 'extra'],
    ])('%s: envia um por um e diz qual falhou', async (_name, tab, button, path) => {
      mocks.upload.mockRejectedValueOnce(new Error('rede'));
      await open();
      openTab(tab);
      fireEvent.click(screen.getByText(button));
      send((await screen.findByRole('dialog')).querySelector('input[type="file"]')!, 'ruim.pdf', 'bom.pdf');
      await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/1 de 2[^]*ruim\.pdf/)));
      expect(mocks.api.post).toHaveBeenCalledTimes(1);
      expect(mocks.api.post).toHaveBeenCalledWith(`/projects/p1/library/${path}`, {
        file: expect.objectContaining({ name: 'bom.pdf', format: 'PDF', url: expect.stringContaining(`projects/p1/library/${path}/`) }),
      });
    });

    it.each([
      ['CAD', /Projetos CAD/, 'cad/c1'],
      ['BIM', /Projetos BIM/, 'bim/b1'],
      ['extras', /Documentos extra/, 'extra/e1'],
      ['fotogrametria', /Produtos fotogramétricos/, 'photogrammetry/l1/files/f1'],
    ])('%s: admin exclui depois de confirmar', async (_name, tab, path) => {
      await open();
      openTab(tab);
      const buttons = document.querySelectorAll('tbody .btn-outline-danger');
      // O modelo BIM principal vem do cadastro e não pode ser excluído por aqui
      expect(buttons).toHaveLength(1);
      fireEvent.click(buttons[0]);
      await confirmDelete();
      expect(mocks.api.delete).toHaveBeenCalledWith(`/projects/p1/library/${path}`);
    });

    it('o ortomosaico da IA aparece nos produtos, só para consulta', async () => {
      await open();
      openTab(/Produtos fotogramétricos/);
      openInspection('Ortomosaico - Voo com IA');
      expect(screen.getByText('orto.tif')).toBeInTheDocument();
      expect(screen.queryByText('Adicionar Arquivos')).not.toBeInTheDocument();
      expect(document.querySelector('.btn-outline-danger')).toBeNull();
    });

    it('cria um levantamento e o deixa aberto', async () => {
      await open();
      openTab(/Produtos fotogramétricos/);
      fireEvent.click(screen.getByText('Novo Levantamento (Data)'));
      fireEvent.change(await screen.findByPlaceholderText(/Levantamento Aéreo/), { target: { value: 'Voo de junho' } });
      fireEvent.change(document.querySelector('.modal input[type="date"]')!, { target: { value: '2026-06-01' } });
      fireEvent.click(screen.getByText('Criar Levantamento'));
      expect(await screen.findByRole('heading', { name: 'Voo de junho' })).toBeInTheDocument();
      expect(mocks.api.post).toHaveBeenCalledWith('/projects/p1/library/photogrammetry', {
        batch: expect.objectContaining({ title: 'Voo de junho', date: '2026-06-01', responsible: 'Ana', files: [] }),
      });
    });
  });

  it('quem não é admin não vê nenhum botão de excluir', async () => {
    mocks.role = 'user';
    await open();
    openInspection('Vistoria antiga');
    expect(photoInput()).toBeInTheDocument();
    for (const tab of [/^Inspeções \(/, /Projetos CAD/, /Projetos BIM/, /Produtos fotogramétricos/, /Documentos extra/]) {
      openTab(tab);
      expect(document.querySelector('.btn-outline-danger')).toBeNull();
    }
  });
});
