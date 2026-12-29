// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import type { IProject } from '../../models/IProject';

// Storage e Firestore em memória
const fake = vi.hoisted(() => ({
  files: new Map<string, { content: string; size?: number; updated: number }>(),
  published: [] as string[],
  project: {} as Record<string, unknown>,
  saveError: null as unknown,
}));

vi.mock('../../config/firebase', () => {
  const notFound = () => Object.assign(new Error('não existe'), { code: 404 });
  const file = (name: string) => ({
    exists: async () => [fake.files.has(name)],
    getMetadata: async () => {
      const found = fake.files.get(name);
      if (!found) throw notFound();
      return [{ size: found.size ?? found.content.length, updated: new Date(found.updated).toISOString() }];
    },
    download: async () => {
      const found = fake.files.get(name);
      if (!found) throw notFound();
      return [Buffer.from(found.content)];
    },
    save: async (content: string) => { fake.files.set(name, { content, updated: Date.now() }); },
    delete: async () => { fake.files.delete(name); },
    makePublic: async () => { fake.published.push(name); },
    getSignedUrl: async ({ action }: { action: string }) => [`https://storage/${name}?${action}`],
  });
  const bucket = {
    name: 'bucket',
    file,
    deleteFiles: async ({ prefix }: { prefix: string }) => {
      for (const name of [...fake.files.keys()]) if (name.startsWith(prefix)) fake.files.delete(name);
    },
  };
  return { storage: { bucket: () => bucket }, db: { collection: () => ({}) } };
});

vi.mock('../../repositories/ProjectRepository', () => ({
  default: class {
    async modify(_id: string, change: (project: unknown) => object) {
      const changes = change(structuredClone(fake.project));
      if (fake.saveError && JSON.stringify(changes).includes('"detections":[{')) throw fake.saveError;
      fake.project = { ...fake.project, ...changes };
      return structuredClone(fake.project);
    }
  },
}));

vi.mock('firebase-admin/app', () => ({
  getApp: () => ({ options: { credential: { getAccessToken: async () => ({ access_token: 'acesso' }) } } }),
}));

import OrthoService from '../OrthoService';

const source = 'projects/p1/inspections/i1/ortho/entrada-11111111-1111-4111-8111-111111111111.tif';
const other = source.replace('entrada-1', 'entrada-2');
const project = () => structuredClone(fake.project) as unknown as IProject;
const inspection = () => project().inspections![0];
const start = (path = source) => new OrthoService().start(project(), 'i1', path, 'voo #1.tif');
const post = vi.spyOn(axios, 'post');

/** O que a tarefa grava no Storage. */
const report = (status: object, detections?: object[]) => {
  const folder = `ortho-jobs/${inspection().orthoJob!.id}`;
  fake.files.set(`${folder}/status.json`, { content: JSON.stringify(status), updated: Date.now() });
  if (detections) fake.files.set(`${folder}/result.json`, { content: JSON.stringify({ detections }), updated: Date.now() });
};

beforeEach(() => {
  fake.files.clear();
  fake.published.length = 0;
  fake.saveError = null;
  fake.project = { id: 'p1', inspections: [{ id: 'i1', images: [], orthoError: 'falha antiga' }] };
  fake.files.set(source, { content: 'tiff', updated: Date.now() });
  post.mockReset().mockResolvedValue({ data: {} });
  vi.stubEnv('PYTHON_SERVICE_URL', 'https://ai-service-1.us-central1.run.app');
  vi.stubEnv('PROJECT_ID_FB', 'meu-projeto');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe('OrthoService', () => {
  it('na nuvem, inicia a tarefa com links que só alcançam os arquivos dela', async () => {
    const updated = await start();
    const [url, body, config] = post.mock.calls[0] as [string, { overrides: { containerOverrides: Array<{ env: Array<{ value: string }> }> } }, object];
    expect(url).toBe('https://run.googleapis.com/v2/projects/meu-projeto/locations/us-central1/jobs/ortho-job:run');
    expect(config).toMatchObject({ headers: { Authorization: 'Bearer acesso' } });

    const task = JSON.parse(body.overrides.containerOverrides[0].env[0].value);
    const id = updated.inspections![0].orthoJob!.id;
    expect(task.source).toBe(`https://storage/${source}?read`);
    expect(task.annotated).toBe(`https://storage/projects/p1/inspections/i1/ortho/${id}_annotated.tif?write`);
    expect(updated.inspections![0]).toMatchObject({ orthoError: null, orthoJob: { originalName: 'voo #1.tif', progress: 0 } });
  });

  it('com a IA local, pede a ela que abra a tarefa', async () => {
    vi.stubEnv('PYTHON_SERVICE_URL', 'http://localhost:8001');
    await start();
    expect(post.mock.calls[0][0]).toBe('http://localhost:8001/process-ortho/');
  });

  it('mostra a etapa sem gravar no banco a cada consulta', async () => {
    await start();
    report({ state: 'running', message: 'Analisando os detalhes: parte 40 de 210', progress: 21 });
    const live = await new OrthoService().sync(project());
    expect(live.inspections![0].orthoJob).toMatchObject({ status: 'Analisando os detalhes: parte 40 de 210', progress: 21 });
    expect(inspection().orthoJob).not.toHaveProperty('status');
  });

  it('guarda o resultado uma vez só, mesmo com duas páginas abertas, e limpa os arquivos', async () => {
    await start();
    const id = inspection().orthoJob!.id;
    report({ state: 'done', message: '', progress: 100 }, [{ class_name: 'C03', confidence: 0.9 }]);
    const opened = project();
    await Promise.all([new OrthoService().sync(opened), new OrthoService().sync(opened)]);

    expect(inspection().orthoResults).toHaveLength(1);
    expect(inspection().orthoResults![0]).toMatchObject({
      url: `https://storage.googleapis.com/bucket/projects/p1/inspections/i1/ortho/${id}_annotated.tif`,
      originalName: 'voo #1.tif',
      detections: [{ class_name: 'C03', status: 'pending', id: expect.any(String) }],
    });
    expect(inspection().orthoJob).toBeNull();
    expect([...fake.files.keys()]).toEqual([]);
  });

  it('mostra o motivo quando a tarefa falha', async () => {
    await start();
    report({ state: 'error', message: 'O ortomosaico precisa ser colorido.', progress: 0 });
    await new OrthoService().sync(project());
    expect(inspection()).toMatchObject({ orthoJob: null, orthoError: 'O ortomosaico precisa ser colorido.' });
  });

  it('avisa quando a tarefa cai sem dizer nada', async () => {
    await start();
    vi.useFakeTimers({ now: Date.now() + 19 * 60 * 1000, toFake: ['Date'] });
    await new OrthoService().sync(project());
    expect(inspection().orthoJob).not.toBeNull();
    vi.setSystemTime(Date.now() + 2 * 60 * 1000);
    await new OrthoService().sync(project());
    expect(inspection()).toMatchObject({ orthoJob: null, orthoError: expect.stringContaining('parou no meio') });
  });

  it('se a tarefa não inicia, libera a inspeção e não registra os links', async () => {
    const error = Object.assign(new Error('403'), { isAxiosError: true, response: { status: 403, data: { error: { message: 'sem permissão' } } }, config: { data: 'https://storage/segredo' } });
    post.mockRejectedValue(error);
    await expect(start()).rejects.toMatchObject({ status: 502 });
    expect(inspection().orthoJob).toBeNull();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('segredo');
  });

  it('uma análise por vez: recusa a segunda sem tocar no arquivo da primeira', async () => {
    await start();
    fake.files.set(other, { content: 'tiff', updated: Date.now() });
    await expect(start(other)).rejects.toMatchObject({ status: 409 });
    expect(fake.files.has(other)).toBe(false);
    await expect(start()).rejects.toMatchObject({ status: 409 });
    expect(fake.files.has(source)).toBe(true);
  });

  it('recusa arquivo que não chegou ou grande demais', async () => {
    await expect(start(other)).rejects.toMatchObject({ status: 400 });
    fake.files.set(source, { content: '', size: 2 * 1024 ** 3, updated: Date.now() });
    await expect(start()).rejects.toMatchObject({ status: 413 });
    expect(post).not.toHaveBeenCalled();
  });

  it('explica quando as anomalias não cabem no projeto', async () => {
    await start();
    report({ state: 'done', message: '', progress: 100 }, [{ class_name: 'C03' }]);
    fake.saveError = Object.assign(new Error('grande demais'), { code: 3 });
    await new OrthoService().sync(project());
    expect(inspection()).toMatchObject({ orthoJob: null, orthoError: expect.stringContaining('mais do que cabe') });
  });
});
