import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import type { IProject } from '../../models/IProject';
import { formatDate, summarize, todayISO } from './summary';
import type { InspectionItem } from './summary';
import ortho from '../../assets/images/ortho/full-1000.webp';
import './userHome.css';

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

  const summary = useMemo(() => projects && summarize(projects, todayISO()), [projects]);

  const inspectionList = (items: InspectionItem[], emptyText: string) =>
    items.length === 0 ? <p className="uh-empty">{emptyText}</p> : (
      <ul className="uh-agenda">
        {items.map(({ projectId, projectName, inspection }) => (
          <li key={inspection.id}>
            <Link to={`/projetos/${projectId}`}>
              <time dateTime={inspection.inspectionDate}>{formatDate(inspection.inspectionDate)}</time>
              <strong>{inspection.inspectionObjective}</strong>
              <span>{projectName}</span>
            </Link>
          </li>
        ))}
      </ul>
    );

  const maxPending = summary?.pendingByProject[0]?.pending || 1;

  return (
    <div className="user-home">
      <section className="uh-top">
        <div>
          <h1>{name ? t('home.hello', { name: name.split(' ')[0] }) : t('home.hello_plain')}</h1>
          <div className="uh-areas">
            <Link to="/projetos" className="uh-area is-ai">
              <strong>{t('sidebar.projects')}</strong>
              <span>{t('home.area_ai')}</span>
            </Link>
            <Link to="/biblioteca" className="uh-area">
              <strong>{t('sidebar.library')}</strong>
              <span>{t('home.area_library')}</span>
            </Link>
          </div>
        </div>
        <img src={ortho} alt="" width="1000" height="899" />
      </section>

      {failed ? (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3" role="alert">
          {t('home.load_error')}
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>{t('home.retry')}</button>
        </div>
      ) : !summary ? (
        <div className="uh-panels" aria-busy="true">
          {[1, 2].map(n => <div key={n} className="skeleton" style={{ height: 300 }} />)}
        </div>
      ) : (
        <div className="uh-panels">
          <section className="panel">
            <h2>{summary.pendingTotal === 0 ? t('home.pending_empty') : t('home.pending_title', { count: summary.pendingTotal })}</h2>
            <ul className="uh-pending">
              {summary.pendingByProject.map(project => (
                <li key={project.id}>
                  <Link to={`/projetos/${project.id}`}>
                    <strong>{project.name}</strong>
                    <span>{project.pending}</span>
                    <i aria-hidden="true"><b style={{ width: `${(project.pending / maxPending) * 100}%` }} /></i>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>{t('home.upcoming_title')}</h2>
            {inspectionList(summary.upcoming, t('home.upcoming_empty'))}
            <h2 className="uh-second">{t('home.recent_title')}</h2>
            {inspectionList(summary.recent, t('home.recent_empty'))}
          </section>
        </div>
      )}
    </div>
  );
};

export default UserHome;
