import React from 'react';
import { useTranslation } from 'react-i18next';
import type { IInspection, IProject } from '../../models/IProject';
import BuildingPhoto from '../../components/BuildingPhoto';
import ResolvedRing from '../../components/ResolvedRing';
import { formatDate } from '../Home/summary';
import { countAnomalies } from './anomalies';

interface ProjectOverviewProps {
  project: IProject;
  inspections: IInspection[];
  isScheduled: (date?: string) => boolean;
  onOpen: (inspection: IInspection) => void;
  onCreate: () => void;
}

/** Abertura do projeto: o que falta resolver, de que tipo, e as inspeções. */
const ProjectOverview: React.FC<ProjectOverviewProps> = ({ project, inspections, isScheduled, onOpen, onCreate }) => {
  const { t } = useTranslation();
  const { total, pending, types } = countAnomalies(inspections);
  const resolved = total - pending;
  const photos = inspections.reduce((sum, inspection) => sum + inspection.images.length, 0);
  const orthos = inspections.reduce((sum, inspection) => sum + (inspection.orthoResults?.length || 0), 0);

  const facts = [
    [t('projects.modal_responsible'), project.responsible],
    [t('projects.modal_building_year'), project.buildingYear],
    [t('projects.modal_built_area'), project.builtArea && `${project.builtArea} m²`],
    [t('projects.modal_roof_typology'), project.roofTypology],
  ].filter(([, value]) => value);

  const headline = pending > 0
    ? t('home.pending_title', { count: pending })
    : t(total > 0 ? 'project_view.all_resolved' : 'project_view.no_anomalies');

  return (
    <>
      <section className="overview-hero">
        <BuildingPhoto src={project.coverImageUrl} />
        <div className="overview-status">
          {inspections.length > 0 ? (
            <>
              <h1>{headline}</h1>
              <div className="overview-progress">
                {total > 0 && <ResolvedRing resolved={resolved} total={total} />}
                <p>
                  {total > 0 && <strong>{t('project_view.resolved_of', { resolved, total })}</strong>}
                  {t('project_view.photos_count', { count: photos })}
                  {orthos > 0 && `, ${t('project_view.orthos_count', { count: orthos })}`}
                </p>
              </div>
            </>
          ) : (
            <>
              <h1>{t('project_view.first_inspection_title')}</h1>
              <p>{t('project_view.first_inspection_text')}</p>
              <button type="button" className="btn btn-primary" onClick={onCreate}>{t('project_view.modal_new_insp_title')}</button>
            </>
          )}
        </div>
      </section>

      {(types.length > 0 || facts.length > 0) && (
        <div className="overview-panels">
          {types.length > 0 && (
            <section className="panel">
              <h2>{t('project_view.pending_by_type')}</h2>
              <ul className="type-bars">
                {types.map(type => (
                  <li key={type.name}>
                    <span>{type.name}</span>
                    <strong>{type.pending}</strong>
                    <i aria-hidden="true"><b style={{ width: `${(type.pending / types[0].pending) * 100}%` }} /></i>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {facts.length > 0 && (
            <section className="panel">
              <h2>{t('project_view.building_data')}</h2>
              <dl className="building-data">
                {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
            </section>
          )}
        </div>
      )}

      {inspections.length > 0 && <section className="view-section">
        <div className="view-section-head">
          <h2>{t('project_view.inspections_title')}</h2>
          <button type="button" className="btn btn-primary" onClick={onCreate}>{t('project_view.modal_new_insp_title')}</button>
        </div>
        <ul className="inspection-cards">
          {inspections.map(inspection => {
            const inspectionPending = countAnomalies([inspection]).pending;
            return (
              <li key={inspection.id}>
                <button type="button" className="inspection-card" onClick={() => onOpen(inspection)}>
                  <span className="inspection-card-photo">
                    <BuildingPhoto src={inspection.images[0]?.url || inspection.orthoResults?.[0]?.previewUrl} />
                  </span>
                  <span className="inspection-card-text">
                    <strong>{inspection.inspectionObjective}</strong>
                    <span>{formatDate(inspection.inspectionDate)}</span>
                    <span>{t('project_view.photos_count', { count: inspection.images.length })}</span>
                    {isScheduled(inspection.inspectionDate)
                      ? <span className="view-tag">{t('project_view.scheduled_inspection')}</span>
                      : inspectionPending > 0 && <span className="view-tag is-pending">{t('projects.pending', { count: inspectionPending })}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>}
    </>
  );
};

export default ProjectOverview;
