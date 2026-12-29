// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import type { IInspection } from '../../models/IProject';

export interface AnomalyType {
  name: string;
  pending: number;
}

/** Total de anomalias, quantas faltam resolver e de que tipos. Sem status conta como pendente, como na Manutenção. */
export function countAnomalies(inspections: IInspection[]) {
  const detections = inspections
    .flatMap(inspection => [...(inspection.images || []), ...(inspection.orthoResults || [])])
    .flatMap((item): { class_name: string; status?: string }[] => item.detections || []);
  const pending = detections.filter(detection => detection.status !== 'resolved');

  const byName = new Map<string, number>();
  pending.forEach(({ class_name }) => byName.set(class_name, (byName.get(class_name) || 0) + 1));
  const types: AnomalyType[] = [...byName]
    .map(([name, count]) => ({ name, pending: count }))
    .sort((a, b) => b.pending - a.pending);

  return { total: detections.length, pending: pending.length, types };
}
