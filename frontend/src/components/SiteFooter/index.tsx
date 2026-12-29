// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { NAV_ITEMS } from '../MainNav/items';
import getecLogo from '../../assets/images/logo_getec_ufba_branco.png';
import './style.css';

/** Rodapé: o que é o site, atalhos para as áreas e quem desenvolve. */
const SiteFooter: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();

  const links = user
    ? NAV_ITEMS.map(({ to, key }) => ({ to, label: t(`sidebar.${key}`) }))
    : [
        { to: '/', label: t('sidebar.home') },
        { to: '/login', label: t('navbar.login') },
        { to: '/register-user', label: t('home.create_account') },
      ];

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-about">
          <strong>SMART TWIN-IE</strong>
          <p>{t('footer.description')}</p>
        </div>

        <nav aria-label={t('footer.navigation')}>
          <h2>{t('footer.navigation')}</h2>
          <ul>
            {links.map(({ to, label }) => <li key={to}><Link to={to}>{label}</Link></li>)}
          </ul>
        </nav>

        <div className="footer-group">
          <h2>{t('footer.development')}</h2>
          <img src={getecLogo} alt="GETEC UFBA" width="614" height="347" />
          <p>{t('footer.research_group')}</p>
        </div>
      </div>

      <div className="site-footer-base">
        <span>© 2024–{new Date().getFullYear()} GETEC, Escola Politécnica da UFBA. {t('footer.rights')}</span>
        <span>{t('footer.version', { version: '1.0.0' })}</span>
      </div>
    </footer>
  );
};

export default SiteFooter;
