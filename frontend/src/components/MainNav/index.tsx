import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FaHome, FaRobot, FaBook, FaUsers } from 'react-icons/fa';
import './style.css';

const ITEMS = [
  { to: '/', key: 'home', icon: FaHome },
  { to: '/projetos', key: 'projects', icon: FaRobot },
  { to: '/biblioteca', key: 'library', icon: FaBook },
  { to: '/usuarios', key: 'users', icon: FaUsers },
];

/** Navegação principal: abas no topo e, no celular, barra fixa embaixo. */
const MainNav: React.FC = () => {
  const { t } = useTranslation();

  return (
    <nav className="main-nav" aria-label={t('sidebar.menu')}>
      {ITEMS.map(({ to, key, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className="main-nav-link">
          <Icon aria-hidden="true" />
          <span>{t(`sidebar.${key}`)}</span>
        </NavLink>
      ))}
    </nav>
  );
};

export default MainNav;
