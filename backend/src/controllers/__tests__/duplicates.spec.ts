// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import express from 'express';

const fake = vi.hoisted(() => ({ images: [] as Array<{ originalName: string; hash: string }> }));

vi.mock('../../config/firebase', () => ({ db: {}, auth: {}, admin: {}, storage: {} }));
vi.mock('../../repositories/ProjectRepository', () => ({
  default: class {
    findById = async () => ({ id: 'p1', inspections: [{ id: 'i1', inspectionDate: '2020-01-01', images: fake.images }] });
  },
}));
vi.mock('../../services/ProjectService', () => ({
  default: class {
    saveReviewedImage = async (data: { originalFileName: string; originalHash: string }) => { fake.images.push({ originalName: data.originalFileName, hash: data.originalHash }); };
  },
}));
vi.mock('../../services/ImageProcessingService', () => ({
  default: class {
    processImage = async () => ({ processed_image_base64: Buffer.from('foto com marcações').toString('base64'), detections: [] });
  },
}));

import ProjectController from '../ProjectController';

let server: Server;

const upload = async (...files: Array<[name: string, content: string]>) => {
  const form = new FormData();
  form.append('projectId', 'p1');
  form.append('inspectionId', 'i1');
  for (const [name, content] of files) form.append('images', new Blob([content]), name);
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { method: 'POST', body: form });
  return res.json() as Promise<{ warnings?: string[] }>;
};

describe('Fotos duplicadas', () => {
  beforeAll(async () => {
    const app = express();
    app.post('/', new ProjectController().processImagesForResults);
    await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  });
  afterAll(() => { server.close(); });
  beforeEach(() => { fake.images = []; });

  it('aceita fotos diferentes com o mesmo nome', async () => {
    await upload(['DJI_0001.JPG', 'voo 1']);
    expect((await upload(['DJI_0001.JPG', 'voo 2'])).warnings).toBeUndefined();
    expect(fake.images).toHaveLength(2);
  });

  it('ignora a mesma foto, ainda que renomeada ou repetida no mesmo envio', async () => {
    await upload(['a.jpg', 'igual'], ['b.jpg', 'igual']);
    expect((await upload(['c.jpg', 'igual'])).warnings).toHaveLength(1);
    expect(fake.images).toHaveLength(1);
  });
});
