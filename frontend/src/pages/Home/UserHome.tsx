import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FaArrowRight, FaBook, FaRobot } from 'react-icons/fa';
import api from '../../services/api';
import type { IProject } from '../../models/IProject';
import { summarize } from './summary';
import type { InspectionItem } from './summary';
import './userHome.css';

const formatDate = (date: string) => date.split('-').reverse().join('/');

const UserHome: React.FC<{ name?: string }> = ({ name }) => {
  const { t } = useTranslation();
  const [projects, setProjects] = useState<IProject[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await api.get<IProject[]>('/projects');
      setProjects(response.data);
    } catch (err) {
      console.error('Erro ao carregar a página inicial:', err);
      setFailed(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const summary = useMemo(() => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    return projects && summarize(projects, today);
  }, [projects]);

  const inspectionList = (items: InspectionItem[], emptyText: string) =>
    items.length === 0 ? <p className="uh-empty">{emptyText}</p> : (
      <ul className="uh-list">
        {items.map(({ projectId, projectName, inspection }) => (
          <li key={inspection.id}>
            <Link to={`/projetos/${projectId}`}>
              <span className="uh-item-text">
                <strong>{inspection.inspectionObjective}</strong>
                <span>{projectName}</span>
              </span>
              <span className="uh-item-side">{formatDate(inspection.inspectionDate)}</span>
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="user-home">
      <h1>{name ? t('home.hello', { name: name.split(' ')[0] }) : t('home.hello_plain')}</h1>
      <p className="page-lead">{t('home.where_to')}</p>

      <div className="uh-areas">
        <Link to="/projetos" className="uh-area">
          <FaRobot className="uh-area-icon" aria-hidden="true" />
          <h2>{t('sidebar.projects')}</h2>
          <p>{t('home.area_ai')}</p>
          <span className="uh-area-link">
            {summary ? t('home.area_ai_open', { count: summary.projectCount }) : t('home.open')} <FaArrowRight aria-hidden="true" />
          </span>
        </Link>
        <Link to="/biblioteca" className="uh-area">
          <FaBook className="uh-area-icon" aria-hidden="true" />
          <h2>{t('sidebar.library')}</h2>
          <p>{t('home.area_library')}</p>
          <span className="uh-area-link">
            {summary ? t('home.area_library_open', { count: summary.libraryCount }) : t('home.open')} <FaArrowRight aria-hidden="true" />
          </span>
        </Link>
      </div>

      {failed ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3" role="alert">
          {t('home.load_error')}
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>{t('home.retry')}</button>
        </div>
      ) : !summary ? (
        <div className="uh-panels" aria-busy="true">
          {[1, 2, 3].map(n => <div key={n} className="skeleton" style={{ height: 260 }} />)}
        </div>
      ) : (
        <div className="uh-panels">
          <section className="uh-panel">
            <h2>{t('home.pending_title')}</h2>
            {summary.pendingTotal === 0 ? <p className="uh-empty">{t('home.pending_empty')}</p> : (
              <>
                <p className="uh-total"><strong>{summary.pendingTotal}</strong> {t('home.pending_total')}</p>
                <ul className="uh-list">
                  {summary.pendingByProject.map(project => (
                    <li key={project.id}>
                      <Link to={`/projetos/${project.id}`}>
                        <span className="uh-item-text"><strong>{project.name}</strong></span>
                        <span className="uh-item-side uh-pending">{project.pending}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="uh-panel">
            <h2>{t('home.upcoming_title')}</h2>
            {inspectionList(summary.upcoming, t('home.upcoming_empty'))}
          </section>

          <section className="uh-panel">
            <h2>{t('home.recent_title')}</h2>
            {inspectionList(summary.recent, t('home.recent_empty'))}
          </section>
        </div>
      )}
    </div>
  );
};

export default UserHome;
