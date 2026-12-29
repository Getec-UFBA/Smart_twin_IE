// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import type { IProject } from '../../models/IProject';
import { formatDate, summarize, todayISO } from './summary';
import type { InspectionItem } from './summary';
import BuildingPhoto from '../../components/BuildingPhoto';
import ResolvedRing from '../../components/ResolvedRing';
import ortho from '../../assets/images/ortho/full-1000.webp';
import roof from '../../assets/images/ortho/roof.webp';
import slab from '../../assets/images/ortho/slab.webp';
import './userHome.css';

/** Início de quem entrou: pendências, áreas do site e inspeções. */
const UserHome: React.FC<{ name?: string }> = ({ name }) => {
  const { t } = useTranslation();
  const [projects, setProjects] = useState<IProject[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<IProject[]>('/projects')
      .then(({ data }) => { if (active) setProjects(data); })
      .catch(err => {
        console.error('Erro ao carregar a página inicial:', err);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt(current => current + 1);
  };

  const summary = useMemo(() => projects && summarize(projects, todayISO()), [projects]);

  const inspectionList = (items: InspectionItem[], emptyText: string) =>
    items.length === 0 ? <p className="uh-empty">{emptyText}</p> : (
      <ul className="uh-agenda">
        {items.map(({ projectId, projectName, inspection }) => {
          const [day, month, year] = formatDate(inspection.inspectionDate).split('/');
          return (
            <li key={inspection.id}>
              <Link to={`/projetos/${projectId}`}>
                <time dateTime={inspection.inspectionDate}><b>{day}/{month}</b>{year}</time>
                <span>
                  <strong>{inspection.inspectionObjective}</strong>
                  {projectName}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );

  const hasPending = !!summary && summary.pendingTotal > 0;
  const resolved = summary ? summary.anomalyTotal - summary.pendingTotal : 0;

  return (
    <div className="user-home">
      <section className="uh-hero">
        <div className="uh-hero-text">
          <h1>{name ? t('home.hello', { name: name.split(' ')[0] }) : t('home.hello_plain')}</h1>
          {summary && (
            <>
              <p>{hasPending ? t('home.pending_title', { count: summary.pendingTotal }) : t('home.pending_empty')}</p>
              {summary.anomalyTotal > 0 && (
                <div className="uh-hero-progress">
                  <ResolvedRing resolved={resolved} total={summary.anomalyTotal} />
                  <span>{t('project_view.resolved_of', { resolved, total: summary.anomalyTotal })}</span>
                </div>
              )}
            </>
          )}
        </div>
        <img src={ortho} alt="" width="1000" height="899" />
      </section>

      <div className="uh-areas">
        <Link to="/projetos" className="uh-area">
          <img src={slab} alt="" />
          <span>
            <strong>{t('sidebar.projects')}</strong>
            {t('home.area_ai')}
            {summary && <b>{t('home.count_projects', { count: summary.projectCount })}</b>}
          </span>
        </Link>
        <Link to="/biblioteca" className="uh-area">
          <img src={roof} alt="" />
          <span>
            <strong>{t('sidebar.library')}</strong>
            {t('home.area_library')}
            {summary && <b>{t('library.count_buildings', { count: summary.libraryCount })}</b>}
          </span>
        </Link>
      </div>

      {failed ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3" role="alert">
          {t('home.load_error')}
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={retry}>{t('home.retry')}</button>
        </div>
      ) : !summary ? (
        <div className="uh-panels" aria-busy="true">
          {[1, 2].map(n => <div key={n} className="skeleton" style={{ height: 300 }} />)}
        </div>
      ) : (
        <div className="uh-panels">
          {hasPending && (
            <section className="panel uh-wide">
              <h2>{t('home.pending_by_project')}</h2>
              <ul className="uh-pending">
                {summary.pendingByProject.map(project => (
                  <li key={project.id}>
                    <Link to={`/projetos/${project.id}`}>
                      <span className="uh-thumb"><BuildingPhoto src={project.coverImageUrl} /></span>
                      <strong>{project.name}</strong>
                      <span>{project.pending}</span>
                      <i aria-hidden="true"><b style={{ width: `${(project.pending / summary.pendingByProject[0].pending) * 100}%` }} /></i>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="panel">
            <h2>{t('home.upcoming_title')}</h2>
            {inspectionList(summary.upcoming, t('home.upcoming_empty'))}
          </section>
          <section className="panel">
            <h2>{t('home.recent_title')}</h2>
            {inspectionList(summary.recent, t('home.recent_empty'))}
          </section>
        </div>
      )}
    </div>
  );
};

export default UserHome;
