import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './style.css';

const ITEMS = [
  { to: '/', key: 'home' },
  { to: '/projetos', key: 'projects' },
  { to: '/biblioteca', key: 'library' },
  { to: '/usuarios', key: 'users' },
];

/** Navegação principal: abas no topo e, no celular, barra fixa embaixo. */
const MainNav: React.FC = () => {
  const { t } = useTranslation();

  return (
    <nav className="main-nav" aria-label={t('sidebar.menu')}>
      {ITEMS.map(({ to, key }) => (
        <NavLink key={to} to={to} end={to === '/'} className="main-nav-link">
          {t(`sidebar.${key}`)}
        </NavLink>
      ))}
    </nav>
  );
};

export default MainNav;
