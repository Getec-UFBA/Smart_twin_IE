// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  role: 'user',
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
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
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { name?: string }) => (options?.name ? `${key} ${options.name}` : key) }),
}));

import Biblioteca from '../index';

const projects = [
  { id: 'p1', name: 'Escola', address: 'Rua das Flores', type: 'Edifício', responsible: 'Caio', inspections: [] },
  { id: 'p2', name: 'Ponte', address: 'Avenida Sul', type: 'Ponte / Viaduto', responsible: 'Bia', inspections: [] },
];

const open = async () => {
  render(
    <MemoryRouter initialEntries={['/biblioteca']}>
      <Routes>
        <Route path="/biblioteca" element={<Biblioteca />} />
        <Route path="/biblioteca/:id" element={<p>edificação aberta</p>} />
      </Routes>
    </MemoryRouter>
  );
  await waitFor(() => expect(document.querySelector('[aria-busy]')).not.toBeInTheDocument());
};
const names = () => [...document.querySelectorAll('.archive-card strong')].map(card => card.textContent);

describe('Biblioteca', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = 'user';
    mocks.api.get.mockResolvedValue({ data: projects });
    mocks.upload.mockImplementation(async (path: string) => ({ ref: path }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(window, 'alert').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('busca por nome, endereço e responsável, e filtra por tipo', async () => {
    await open();
    expect(names()).toEqual(['Escola', 'Ponte']);
    const search = screen.getByRole('searchbox');
    for (const [term, found] of [['ESCOLA', 'Escola'], ['avenida', 'Ponte'], ['caio', 'Escola']]) {
      fireEvent.change(search, { target: { value: term } });
      expect(names()).toEqual([found]);
    }
    fireEvent.change(search, { target: { value: 'nada disso' } });
    expect(screen.getByText('library.empty_title')).toBeInTheDocument();
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ponte / Viaduto' }));
    expect(names()).toEqual(['Ponte']);
  });

  it('a busca funciona mesmo com edificação sem endereço', async () => {
    mocks.api.get.mockResolvedValue({ data: [{ ...projects[0], address: undefined }, projects[1]] });
    await open();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sul' } });
    expect(names()).toEqual(['Ponte']);
  });

  it('cria a edificação só na Biblioteca, com a capa enviada, e abre a página dela', async () => {
    mocks.api.post.mockResolvedValue({ data: { id: 'novo' } });
    URL.createObjectURL = () => 'blob:capa';
    await open();
    fireEvent.click(screen.getByText('library.new_building'));
    fireEvent.change(await screen.findByPlaceholderText('Ex: Pavilhão de Aulas da Federação'), { target: { value: 'Pavilhão' } });
    fireEvent.change(screen.getByPlaceholderText(/Aristides Novis/), { target: { value: 'Rua Nova' } });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File(['x'], 'minha capa.jpg', { type: 'image/jpeg' })] } });
    fireEvent.click(screen.getByText('Criar Projeto'));
    expect(await screen.findByText('edificação aberta')).toBeInTheDocument();
    expect(mocks.api.post).toHaveBeenCalledWith('/projects', expect.objectContaining({
      name: 'Pavilhão',
      address: 'Rua Nova',
      responsible: 'Ana',
      onlyLibrary: true,
      coverImageUrl: expect.stringMatching(/^https:\/\/arquivos\/library\/covers\/\d+_minha_capa\.jpg$/),
    }));
  });

  it('se a criação falhar, avisa e mantém o que foi digitado', async () => {
    mocks.api.post.mockRejectedValue(new Error('fora do ar'));
    await open();
    fireEvent.click(screen.getByText('library.new_building'));
    fireEvent.change(await screen.findByPlaceholderText('Ex: Pavilhão de Aulas da Federação'), { target: { value: 'Pavilhão' } });
    fireEvent.change(screen.getByPlaceholderText(/Aristides Novis/), { target: { value: 'Rua Nova' } });
    fireEvent.click(screen.getByText('Criar Projeto'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Erro ao criar projeto.'));
    expect(screen.getByDisplayValue('Pavilhão')).toBeInTheDocument();
  });

  it('quem não é admin edita, mas não vê o botão de excluir', async () => {
    await open();
    expect(screen.getByLabelText('library.edit_label Escola')).toBeInTheDocument();
    expect(screen.queryByLabelText('library.delete_label Escola')).not.toBeInTheDocument();
  });

  it('admin só exclui depois de confirmar, e a edificação sai da lista', async () => {
    mocks.role = 'admin';
    mocks.api.delete.mockResolvedValue({});
    await open();
    fireEvent.click(screen.getByLabelText('library.delete_label Escola'));
    const dialog = await screen.findByRole('dialog');
    expect(mocks.api.delete).not.toHaveBeenCalled();
    fireEvent.click(dialog.querySelector('.btn-danger')!);
    await waitFor(() => expect(names()).toEqual(['Ponte']));
    expect(mocks.api.delete).toHaveBeenCalledWith('/projects/p1');
  });

  it('se a exclusão falhar, a edificação continua na lista', async () => {
    mocks.role = 'admin';
    mocks.api.delete.mockRejectedValue(new Error('fora do ar'));
    await open();
    fireEvent.click(screen.getByLabelText('library.delete_label Escola'));
    fireEvent.click((await screen.findByRole('dialog')).querySelector('.btn-danger')!);
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(names()).toEqual(['Escola', 'Ponte']);
  });
});
