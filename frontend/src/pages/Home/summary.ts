import type { IInspection, IProject } from '../../models/IProject';

export interface InspectionItem {
  projectId: string;
  projectName: string;
  inspection: IInspection;
}

const LIST_SIZE = 5;

// Mesma regra da tela de Manutenção: sem status definido conta como pendente
const countPending = (inspection: IInspection) =>
  [...(inspection.images || []), ...(inspection.orthoResults || [])]
    .flatMap((item): { status?: string }[] => item.detections || [])
    .filter(detection => detection.status !== 'resolved').length;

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

  const pendingByProject = aiProjects
    .map(({ id, name }) => ({
      id,
      name,
      pending: inspections.filter(item => item.projectId === id).reduce((sum, item) => sum + countPending(item.inspection), 0),
    }))
    .filter(project => project.pending > 0)
    .sort((a, b) => b.pending - a.pending);

  return {
    projectCount: aiProjects.length,
    libraryCount: projects.length,
    pendingTotal: pendingByProject.reduce((sum, project) => sum + project.pending, 0),
    pendingByProject: pendingByProject.slice(0, LIST_SIZE),
    upcoming: upcoming.slice(0, LIST_SIZE),
    recent: recent.slice(0, LIST_SIZE),
  };
}
