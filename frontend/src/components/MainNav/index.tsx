// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NAV_ITEMS } from './items';
import './style.css';

/** Navegação principal: abas no topo e, no celular, barra fixa embaixo. */
const MainNav: React.FC = () => {
  const { t } = useTranslation();

  return (
    <nav className="main-nav" aria-label={t('sidebar.menu')}>
      {NAV_ITEMS.map(({ to, key }) => (
        <NavLink key={to} to={to} end={to === '/'} className="main-nav-link">
          {t(`sidebar.${key}`)}
        </NavLink>
      ))}
    </nav>
  );
};

export default MainNav;
