// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import type { Server } from 'http';
import type { AddressInfo } from 'net';

// Firestore/Auth/Storage em memória: as rotas, middlewares e serviços são os reais.
type Data = Record<string, unknown> & { inspections?: Array<Record<string, unknown>> };
type FakeRef = { get: () => Promise<unknown>; update: (data: Data) => Promise<void> };
type FakeTransaction = { get: (ref: FakeRef) => Promise<unknown>; update: (ref: FakeRef, data: Data) => Promise<void> };

const fake = vi.hoisted(() => ({
  docs: {} as Record<string, Data>,
  claims: {} as Record<string, Data>,
  deletedFiles: [] as string[],
  verified: new Set<string>(),
  failReads: false,
}));

vi.mock('../../config/firebase', () => {
  const doc = (path: string) => ({
    get: async () => (fake.failReads && path.startsWith('projects/') ? Promise.reject(new Error('Firestore fora do ar')) : {
      exists: path in fake.docs,
      id: path.split('/')[1],
      data: () => fake.docs[path],
      ref: doc(path),
    }),
    set: async (data: Data, opts?: { merge?: boolean }) => { fake.docs[path] = opts?.merge ? { ...fake.docs[path], ...data } : data; },
    update: async (data: Data) => { fake.docs[path] = { ...fake.docs[path], ...data }; },
    delete: async () => { delete fake.docs[path]; },
  });
  return {
    db: {
      runTransaction: async (run: (transaction: FakeTransaction) => unknown) => run({ get: ref => ref.get(), update: (ref, data) => ref.update(data) }),
      collection: (name: string) => ({ doc: (id: string) => doc(`${name}/${id}`), get: async () => ({ size: 0, docs: [] }) }),
    },
    auth: {
      // O token de teste é o próprio uid; a role vem do documento do usuário.
      verifyIdToken: async (uid: string) => ({ uid, email: `${uid}@exemplo.com`, email_verified: fake.verified.has(uid) }),
      getUser: async (uid: string) => {
        if (!(`users/${uid}` in fake.docs)) throw Object.assign(new Error('nao existe'), { code: 'auth/user-not-found' });
        return { uid, email: `${uid}@exemplo.com`, customClaims: {} };
      },
      setCustomUserClaims: async (uid: string, claims: Data) => { fake.claims[uid] = claims; },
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
  fake.verified.clear();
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

  it('papel pré-autorizado só vale com e-mail verificado', async () => {
    for (const uid of ['novo', 'comprovado']) fake.docs[`authorized_emails/${uid}@exemplo.com`] = { role: 'admin' };
    fake.verified.add('comprovado');
    await call('GET', '/projects', 'novo');
    await call('POST', '/users', 'novo', { name: 'Novo' });
    await call('POST', '/users', 'comprovado', { name: 'Comprovado' });
    expect(fake.claims).toEqual({ novo: { role: 'user' }, comprovado: { role: 'admin' } });
  });

  it('refazer o cadastro não muda um papel já definido', async () => {
    fake.docs['authorized_emails/membro@exemplo.com'] = { role: 'admin' };
    fake.verified.add('membro');
    await call('POST', '/users', 'membro', { name: 'Membro' });
    await call('POST', '/users', 'chefe', { name: 'Chefe' });
    expect(fake.claims).toEqual({ membro: { role: 'user' }, chefe: { role: 'admin' } });
  });
});

describe('Promoção de usuários (PATCH /users/:id/role)', () => {
  it('admin promove e rebaixa, com efeito imediato', async () => {
    expect((await call('PATCH', '/users/membro/role', 'chefe', { role: 'admin' })).status).toBe(200);
    expect(fake.claims.membro).toEqual({ role: 'admin' });
    expect((await call('GET', '/users/authorized', 'membro')).status).toBe(200);

    expect((await call('PATCH', '/users/membro/role', 'chefe', { role: 'user' })).status).toBe(200);
    expect((await call('GET', '/users/authorized', 'membro')).status).toBe(403);
  });

  it('membro não promove ninguém e admin não altera o próprio papel', async () => {
    expect((await call('PATCH', '/users/membro/role', 'membro', { role: 'admin' })).status).toBe(403);
    expect((await call('PATCH', '/users/chefe/role', 'chefe', { role: 'user' })).status).toBe(400);
    expect(fake.docs['users/membro'].role).toBe('user');
    expect(fake.docs['users/chefe'].role).toBe('admin');
  });

  it('recusa papel inválido e conta inexistente', async () => {
    expect((await call('PATCH', '/users/membro/role', 'chefe', { role: 'dono' })).status).toBe(400);
    expect((await call('PATCH', '/users/ninguem/role', 'chefe', { role: 'admin' })).status).toBe(404);
    expect(fake.docs['users/ninguem']).toBeUndefined();
  });
});

describe('Exclusão de arquivos da biblioteca', () => {
  const url = (path: string, bucket = 'bucket') =>
    `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}?alt=media&token=x`;
  const cad = 'projects/p1/library/cad/a_planta baixa.dwg';

  it('apaga o arquivo do Storage junto com o registro', async () => {
    fake.docs['projects/p1'].cadFiles = [{ id: 'c1', url: url(cad) }, { id: 'c2', url: url('projects/p1/library/cad/b.dwg') }];
    expect((await call('DELETE', '/projects/p1/library/cad/c1', 'chefe')).status).toBe(200);
    expect(fake.deletedFiles).toEqual([cad]);
    expect(fake.docs['projects/p1'].cadFiles).toHaveLength(1);
  });

  it('excluir um lote apaga todos os arquivos dele', async () => {
    const paths = ['x', 'y'].map(name => `projects/p1/library/photogrammetry/b1/${name}.las`);
    fake.docs['projects/p1'].photogrammetryProducts = [
      { id: 'b1', files: paths.map((path, i) => ({ id: `${i}`, url: url(path) })) },
      { id: 'b2', files: [{ id: 'z', url: url('projects/p1/library/photogrammetry/b2/z.las') }] },
    ];
    await call('DELETE', '/projects/p1/library/photogrammetry/b1', 'chefe');
    expect(fake.deletedFiles.sort()).toEqual(paths);
  });

  it.each([
    ['de outro projeto', url('projects/p2/library/cad/a.dwg')],
    ['de uma inspeção', url('projects/p1/inspections/i1/images/a.jpg')],
    ['de outro bucket', url(cad, 'outro')],
    ['malformada', 'https://firebasestorage.googleapis.com/v0/b/bucket/o/%E0%A4%A'],
  ])('não apaga nada quando a URL é %s', async (_caso, badUrl) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.docs['projects/p1'].cadFiles = [{ id: 'c1', url: badUrl }];
    expect((await call('DELETE', '/projects/p1/library/cad/c1', 'chefe')).status).toBe(200);
    log.mockRestore();
    expect(fake.deletedFiles).toEqual([]);
  });

  it('mantém o arquivo se outro registro ainda o usa', async () => {
    fake.docs['projects/p1'].cadFiles = [{ id: 'c1', url: url(cad) }, { id: 'c2', url: url(cad) }];
    await call('DELETE', '/projects/p1/library/cad/c1', 'chefe');
    expect(fake.deletedFiles).toEqual([]);
  });
});

describe('Dados do laudo na inspeção', () => {
  const saved = () => fake.docs['projects/p1'].inspections || [];

  it('salva na criação só os campos conhecidos e preenchidos', async () => {
    const res = await call('POST', '/projects/p1/inspections', 'membro', {
      inspectionType: 'Visual', inspectionObjective: 'Telhado', inspectionDate: '2026-01-01', inspectionResponsible: 'Ana',
      reportInfo: { observer: ' Bia ', unitContact: '', address: { x: 1 }, role: 'admin' },
    });
    expect(res.status).toBe(201);
    expect(saved()[1].reportInfo).toEqual({ observer: 'Bia' });
  });

  it('edita e limpa os campos sem mexer no resto da inspeção', async () => {
    fake.docs['projects/p1'].inspections = [{ id: 'i1', inspectionObjective: 'Telhado', images: [{ url: 'a' }], reportInfo: { observer: 'Bia' } }];
    await call('PUT', '/projects/p1/inspections/i1', 'membro', { inspectionObjective: 'Cobertura' });
    expect(saved()[0].reportInfo).toEqual({ observer: 'Bia' });
    await call('PUT', '/projects/p1/inspections/i1', 'membro', { reportInfo: { observer: '', requester: 'Caio' } });
    expect(saved()[0]).toEqual({ id: 'i1', inspectionObjective: 'Cobertura', images: [{ url: 'a' }], reportInfo: { requester: 'Caio' } });
  });
});

describe('Entradas maliciosas ou incompletas', () => {
  it.each(['..%2F..%2Fsrc', '..%2Fuploads', '..%2F', 'abc'])('recusa reviewId fora do formato: %s', async (id) => {
    const target = { projectId: 'p1', inspectionId: 'i1' };
    const results = await Promise.all([
      call('GET', `/projects/review/${id}`, 'membro'),
      call('GET', `/projects/review/${id}/images/${id}`, 'membro'),
      call('POST', `/projects/review/${id}/save`, 'membro', target),
    ]);
    for (const res of results) expect([400, 404]).toContain(res.status);
  });

  it('inspeção incompleta responde 400', async () => {
    expect((await call('POST', '/projects/p1/inspections', 'membro', {})).status).toBe(400);
  });

  it('erro inesperado em handler async vira resposta 500, sem derrubar o servidor', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.failReads = true;
    expect((await call('GET', '/projects/p1', 'chefe')).status).toBe(500);
    fake.failReads = false;
    log.mockRestore();
    expect((await call('GET', '/projects/p1', 'chefe')).status).toBe(200);
  });

  it('limita relatórios por usuário', async () => {
    const statuses: number[] = [];
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (let i = 0; i < 11; i++) statuses.push((await call('GET', '/projects/nao-existe/report/pdf/inspections/i1', 'membro')).status);
    log.mockRestore();
    expect(statuses.slice(0, 10)).not.toContain(429);
    expect(statuses[10]).toBe(429);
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

describe('Ortomosaico (POST /projects/process-ortho)', () => {
  const body = { projectId: 'p1', inspectionId: 'i1', storagePath: 'projects/p1/inspections/i1/ortho/x.tif', originalName: 'x.tif' };

  it('exige login e dados completos', async () => {
    expect((await call('POST', '/projects/process-ortho', undefined, body)).status).toBe(401);
    expect((await call('POST', '/projects/process-ortho', 'membro', { ...body, storagePath: { a: 1 } })).status).toBe(400);
    expect((await call('POST', '/projects/process-ortho', 'membro', { ...body, inspectionId: 'i2' })).status).toBe(404);
  });

  it.each([
    'projects/p1/inspections/i1/ortho/x.tif',
    'projects/p2/inspections/i1/ortho/entrada-11111111-1111-4111-8111-111111111111.tif',
    'projects/p1/inspections/i1/ortho/../../../p2/entrada-11111111-1111-4111-8111-111111111111.tif',
    'projects/p1/inspections/i1/ortho/entrada-11111111-1111-4111-8111-111111111111.exe',
  ])('recusa arquivo fora da pasta de envio ou de outro tipo: %s', async storagePath => {
    fake.docs['projects/p1'].inspections = [{ id: 'i1', images: [], inspectionDate: '2020-01-01' }];
    expect((await call('POST', '/projects/process-ortho', 'membro', { ...body, storagePath })).status).toBe(400);
    expect(fake.deletedFiles).toEqual([]);
  });

  it.each(['ortho-status', 'ortho-callback'])('a rota antiga %s, aberta à IA, não existe mais', async route => {
    expect((await call('POST', `/projects/${route}`, undefined, body)).status).toBe(401);
    expect((await call('POST', `/projects/${route}`, 'membro', body)).status).toBe(404);
  });
});
