import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import type { Server } from 'http';
import type { AddressInfo } from 'net';

// Firestore/Auth/Storage em memória: as rotas, middlewares e serviços são os reais.
const fake = vi.hoisted(() => ({
  docs: {} as Record<string, any>,
  claims: {} as Record<string, any>,
  deletedFiles: [] as string[],
}));

vi.mock('../../config/firebase', () => {
  const doc = (path: string) => ({
    get: async () => ({
      exists: path in fake.docs,
      id: path.split('/')[1],
      data: () => fake.docs[path],
      ref: doc(path),
    }),
    set: async (data: any, opts?: any) => { fake.docs[path] = opts?.merge ? { ...fake.docs[path], ...data } : data; },
    update: async (data: any) => { fake.docs[path] = { ...fake.docs[path], ...data }; },
    delete: async () => { delete fake.docs[path]; },
  });
  return {
    admin: { apps: [] },
    db: { collection: (name: string) => ({ doc: (id: string) => doc(`${name}/${id}`), get: async () => ({ size: 0, docs: [] }) }) },
    auth: {
      // O token de teste é o próprio uid; a role vem do documento do usuário.
      verifyIdToken: async (uid: string) => ({ uid, email: `${uid}@exemplo.com` }),
      setCustomUserClaims: async (uid: string, claims: any) => { fake.claims[uid] = claims; },
    },
    storage: {
      bucket: () => ({
        name: 'bucket',
        deleteFiles: async () => {},
        file: (name: string) => ({ exists: async () => [true], delete: async () => { fake.deletedFiles.push(name); } }),
      }),
    },
  };
});

import express from 'express';
import routes from '../index';
import { createCallbackToken } from '../../config/serviceAuth';

let server: Server;
let base: string;

const call = (method: string, path: string, uid?: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(uid ? { Authorization: `Bearer ${uid}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterAll(() => { server.close(); });

beforeEach(() => {
  for (const key of Object.keys(fake.docs)) delete fake.docs[key];
  for (const key of Object.keys(fake.claims)) delete fake.claims[key];
  fake.deletedFiles.length = 0;
  fake.docs['users/chefe'] = { email: 'chefe@exemplo.com', role: 'admin' };
  fake.docs['users/membro'] = { email: 'membro@exemplo.com', role: 'user' };
  fake.docs['projects/p1'] = { name: 'Prédio', userId: 'chefe', inspections: [{ id: 'i1', images: [] }], cadFiles: [{ id: 'c1' }] };
});

describe('Cadastro (POST /users)', () => {
  it('exige token', async () => {
    expect((await call('POST', '/users', undefined, { id: 'x', email: 'x@x.com', role: 'admin' })).status).toBe(401);
    expect(fake.claims).toEqual({});
  });

  it('ignora id, e-mail e role enviados no corpo', async () => {
    const res = await call('POST', '/users', 'novo', { id: 'chefe', email: 'chefe@exemplo.com', role: 'admin', name: 'Novo' });
    expect(res.status).toBe(201);
    expect(fake.docs['users/novo']).toMatchObject({ email: 'novo@exemplo.com', role: 'user', name: 'Novo' });
    expect(fake.claims).toEqual({ novo: { role: 'user' } });
    expect(fake.docs['users/chefe'].email).toBe('chefe@exemplo.com');
  });

  it('aplica o papel pré-autorizado e não rebaixa quem já é admin', async () => {
    fake.docs['authorized_emails/novo@exemplo.com'] = { role: 'admin' };
    await call('POST', '/users', 'novo', { name: 'Novo' });
    await call('POST', '/users', 'chefe', { name: 'Chefe' });
    expect(fake.claims).toEqual({ novo: { role: 'admin' }, chefe: { role: 'admin' } });
  });
});

describe('Permissões', () => {
  const adminOnly: Array<[string, string]> = [
    ['POST', '/users/authorize'],
    ['GET', '/users/authorized'],
    ['DELETE', '/projects/p1'],
    ['DELETE', '/projects/p1/inspections/i1'],
    ['DELETE', '/projects/p1/inspections/i1/images/a.jpg'],
    ['DELETE', '/projects/p1/inspections/i1/ortho/a.tif'],
    ['DELETE', '/projects/p1/library/cad/c1'],
    ['DELETE', '/projects/p1/library/bim/b1'],
    ['DELETE', '/projects/p1/library/extra/e1'],
    ['DELETE', '/projects/p1/library/photogrammetry/l1'],
    ['DELETE', '/projects/p1/library/photogrammetry/l1/files/f1'],
  ];

  it.each(adminOnly)('membro não pode %s %s', async (method, path) => {
    const before = structuredClone(fake.docs);
    expect((await call(method, path, 'membro', method === 'POST' ? { email: 'membro@exemplo.com', role: 'admin' } : undefined)).status).toBe(403);
    expect(fake.docs).toEqual(before);
  });

  it('admin pode excluir projeto', async () => {
    expect((await call('DELETE', '/projects/p1', 'chefe')).status).toBe(204);
    expect(fake.docs['projects/p1']).toBeUndefined();
  });

  it('membro edita dados cadastrais, mas não apaga conteúdo pelo PUT', async () => {
    const res = await call('PUT', '/projects/p1', 'membro', { name: 'Novo nome', inspections: [], cadFiles: [], userId: 'membro' });
    expect(res.status).toBe(200);
    expect(fake.docs['projects/p1']).toMatchObject({
      name: 'Novo nome', userId: 'chefe', inspections: [{ id: 'i1' }], cadFiles: [{ id: 'c1' }],
    });
  });

  it('membro cria projeto e inspeção', async () => {
    expect((await call('POST', '/projects', 'membro', { name: 'Outro' })).status).toBe(201);
    expect((await call('POST', '/projects/p1/inspections', 'membro', {
      inspectionType: 'Visual', inspectionObjective: 'Vistoria', inspectionDate: '2026-01-01', inspectionResponsible: 'Membro',
    })).status).toBe(201);
  });

  it('troca de avatar só apaga arquivos da pasta do próprio usuário', async () => {
    fake.docs['users/membro'].avatarUrl = 'https://storage.googleapis.com/bucket/projects/p1/planta.dwg';
    await call('PATCH', '/profile/avatar', 'membro', { avatarUrl: 'https://storage.googleapis.com/bucket/avatars/membro/a.png' });
    expect(fake.deletedFiles).toEqual([]);
    await call('PATCH', '/profile/avatar', 'membro', { avatarUrl: 'https://exemplo.com/b.png' });
    expect(fake.deletedFiles).toEqual(['avatars/membro/a.png']);
  });
});

describe('Callbacks da IA', () => {
  const body = { projectId: 'p1', inspectionId: 'i1', status: 'ok' };
  const status = (token?: string, payload: unknown = body) =>
    call('POST', '/projects/ortho-status', undefined, payload, token ? { 'X-Callback-Token': token } : {});

  it('aceita a assinatura da própria inspeção', async () => {
    expect((await status(createCallbackToken('p1', 'i1'))).status).toBe(200);
    expect(fake.docs['projects/p1'].inspections[0].orthoStatus).toBe('ok');
  });

  it('recusa sem assinatura, adulterada, de outra inspeção ou expirada', async () => {
    const token = createCallbackToken('p1', 'i1');
    expect((await status()).status).toBe(401);
    expect((await status(token.replace(/^\d/, '9'))).status).toBe(401);
    expect((await status(token, { ...body, inspectionId: 'i2' })).status).toBe(401);
    expect((await call('POST', '/projects/ortho-callback', undefined, body)).status).toBe(401);

    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 7 * 60 * 60 * 1000);
    expect((await status(token)).status).toBe(401);
    now.mockRestore();
  });
});
