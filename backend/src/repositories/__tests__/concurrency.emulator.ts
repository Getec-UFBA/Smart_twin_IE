// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Este teste só pode rodar no emulador: npm run test:emulators');
}

vi.mock('../../config/firebase', async () => {
  const { initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp({ projectId: 'demo-smart-twin' }));
  db.settings({ ignoreUndefinedProperties: true });
  return { db, auth: {}, storage: { bucket: () => ({ name: 'bucket' }) } };
});

import { db } from '../../config/firebase';
import ProjectService from '../../services/ProjectService';
import type { IInspection } from '../../models/IProject';

const ref = () => db.collection('projects').doc('p1');
const people = Array.from({ length: 8 }, (_, i) => i);

describe('Edições simultâneas no mesmo projeto', () => {
  beforeEach(async () => {
    await ref().set({ name: 'Prédio', inspections: [{ id: 'i1', images: [] }, { id: 'i2', images: [] }] });
  });

  it('nenhuma foto se perde quando várias pessoas salvam ao mesmo tempo', async () => {
    await Promise.all(people.map(i => new ProjectService().addImagesToInspection({
      projectId: 'p1',
      inspectionId: i % 2 ? 'i1' : 'i2',
      images: [{ url: `foto-${i}`, originalName: `${i}.jpg`, hash: `${i}`, size: 1, detections: [] }],
    })));

    const saved = (await ref().get()).data()!.inspections.flatMap((i: IInspection) => i.images.map(img => img.url));
    expect(saved.sort()).toEqual(people.map(i => `foto-${i}`));
  });

  it('não cria duas inspeções com o mesmo objetivo', async () => {
    const results = await Promise.allSettled(people.slice(0, 3).map(() => new ProjectService().createInspection({
      projectId: 'p1', inspectionType: 'Rotina', inspectionObjective: 'Telhado', inspectionDate: '2026-01-01', inspectionResponsible: 'Ana',
    })));
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((await ref().get()).data()!.inspections).toHaveLength(3);
  });
});
