// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import type { IInspection, IProject } from '../../models/IProject';
import { countAnomalies } from '../ProjectView/anomalies';

export interface InspectionItem {
  projectId: string;
  projectName: string;
  inspection: IInspection;
}

const LIST_SIZE = 5;

/** Data de hoje em Salvador/Brasília, no formato AAAA-MM-DD. */
export const todayISO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export const formatDate = (date?: string) => (date ? date.split('-').reverse().join('/') : '');

/** Situação do projeto na IA: anomalias (total e pendentes) e data da última inspeção já feita. */
export function projectStatus(project: IProject, today: string) {
  const inspections = (project.inspections || []).filter(inspection => !inspection.isPast);
  const { total, pending } = countAnomalies(inspections);
  return {
    total,
    pending,
    lastInspection: inspections.map(inspection => inspection.inspectionDate || '').filter(date => date && date <= today).sort().pop(),
  };
}

/** Resumo da página inicial, só com o que é de Projetos com IA. `today` no formato AAAA-MM-DD. */
export function summarize(projects: IProject[], today: string) {
  const aiProjects = projects.filter(project => !project.onlyLibrary);
  const inspections: InspectionItem[] = aiProjects.flatMap(project =>
    (project.inspections || [])
      .filter(inspection => !inspection.isPast)
      .map(inspection => ({ projectId: project.id, projectName: project.name, inspection }))
  );
  const byDate = (a: InspectionItem, b: InspectionItem) =>
    (a.inspection.inspectionDate || '').localeCompare(b.inspection.inspectionDate || '');

  const upcoming = inspections.filter(item => item.inspection.inspectionDate >= today).sort(byDate);
  const recent = inspections.filter(item => item.inspection.inspectionDate < today).sort(byDate).reverse();

  const status = aiProjects.map(project => ({ project, ...projectStatus(project, today) }));
  const pendingByProject = status
    .map(({ project, pending }) => ({ id: project.id, name: project.name, coverImageUrl: project.coverImageUrl, pending }))
    .filter(project => project.pending > 0)
    .sort((a, b) => b.pending - a.pending);

  return {
    projectCount: aiProjects.length,
    libraryCount: projects.length,
    anomalyTotal: status.reduce((sum, project) => sum + project.total, 0),
    pendingTotal: pendingByProject.reduce((sum, project) => sum + project.pending, 0),
    pendingByProject: pendingByProject.slice(0, LIST_SIZE),
    upcoming: upcoming.slice(0, LIST_SIZE),
    recent: recent.slice(0, LIST_SIZE),
  };
}
