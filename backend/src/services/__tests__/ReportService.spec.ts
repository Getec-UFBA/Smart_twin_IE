// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../config/firebase', () => ({ db: {}, storage: {}, auth: {}, admin: {} }));

import ReportService from '../ReportService';
import type { IProject } from '../../models/IProject';

const html = (project: object): string => new ReportService()['generateHtmlReport'](project as IProject);

describe('ReportService (HTML do laudo)', () => {
  it('mostra "Não informado" em vez de inventar dados', () => {
    const report = html({ name: 'Prédio', inspections: [{ id: 'i1', images: [] }] });
    for (const invented of ['Alisson', 'Matheus', 'Jadi', '99999', '1000', 'Fibrocimento', 'agosto de 2022', '160526', 'Antônio Carlos']) {
      expect(report).not.toContain(`</strong> ${invented}`);
      expect(report.split('<div class="info-container">').slice(1).join('')).not.toContain(invented);
    }
    expect(report).toContain('<strong>Área construída:</strong> Não informado<');
  });

  it('mantém os dados preenchidos', () => {
    const report = html({ name: 'Prédio', builtArea: '3200', inspections: [{ id: 'i1', images: [], inspectionDate: '2026-03-12' }] });
    expect(report).toContain('3200 m²');
    expect(report).toContain('12 de março de 2026');
    expect(report).toContain('<strong>ID:</strong> A120326<');
  });

  it('usa os dados da inspeção e, na falta deles, os do projeto', () => {
    const report = html({
      name: 'Prédio', unitDirector: 'Diretora do projeto', address: 'Rua do projeto', builtArea: '3200',
      inspections: [{ id: 'i1', images: [], reportInfo: { observer: 'Bia', unitContact: '(71) 0000-0000', address: 'Rua da inspeção' } }],
    });
    for (const item of [
      'Observador:</strong> Bia<', 'Contato do responsável:</strong> (71) 0000-0000<', 'Endereço:</strong> Rua da inspeção<',
      'Responsável pela unidade:</strong> Diretora do projeto<', 'Área construída:</strong> 3200 m²<',
    ]) expect(report).toContain(item);
  });

  it('separa o responsável técnico do piloto do drone', () => {
    const report = html({ name: 'Prédio', inspections: [{ id: 'i1', images: [], inspectionResponsible: 'Ana', reportInfo: { dronePilot: 'Davi' } }] });
    expect(report).toContain('Piloto do drone:</strong> Davi<');
    expect(report).toMatch(/Responsável técnico<\/h3>\s*<div class="info-container">\s*<div class="info-item"><strong>Nome:<\/strong> Ana</);
  });

  it('escapa HTML vindo de projeto, inspeção, imagem e classe', () => {
    const evil = '"><script>x()</script>';
    const report = html({
      name: evil, address: evil, responsible: evil, unitDirector: evil, buildingYear: evil, builtArea: evil, roofTypology: evil,
      inspections: [{
        id: 'i1', reportInfo: { dronePilot: evil, observer: evil, unitContact: evil, requester: evil }, inspectionResponsible: evil, inspectionDate: evil,
        images: [{ url: evil, detections: [{ class_name: evil, confidence: 0.9, box: {} }] }],
        orthoResults: [{ url: evil, previewUrl: evil, detections: [{ class_name: evil, confidence: 0.9, pixel_box: {} }] }],
      }],
    });
    expect(report).not.toContain('<script>x()');
  });
});
