import { describe, it, expect, vi } from 'vitest';

vi.mock('../../config/firebase', () => ({ db: {}, storage: {}, auth: {}, admin: {} }));

import ReportService from '../ReportService';

const html = (project: any): string => (new ReportService() as any).generateHtmlReport(project);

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

  it('escapa HTML vindo de projeto, inspeção, imagem e classe', () => {
    const evil = '"><script>x()</script>';
    const report = html({
      name: evil, address: evil, responsible: evil, unitDirector: evil, buildingYear: evil, builtArea: evil, roofTypology: evil,
      inspections: [{
        id: 'i1', inspectionResponsible: evil, inspectionDate: evil,
        images: [{ url: evil, detections: [{ class_name: evil, confidence: 0.9, box: {} }] }],
        orthoResults: [{ url: evil, previewUrl: evil, detections: [{ class_name: evil, confidence: 0.9, pixel_box: {} }] }],
      }],
    });
    expect(report).not.toContain('<script>x()');
  });
});
