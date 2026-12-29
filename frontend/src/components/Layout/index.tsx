// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useContext } from 'react';
import { Container, Dropdown, Image, Badge } from 'react-bootstrap';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { ThemeContext } from '../../contexts/ThemeContext';
import ThemeToggleSwitch from '../ThemeToggleSwitch';
import LanguageSwitcher from '../LanguageSwitcher';
import MainNav from '../MainNav';
import SiteFooter from '../SiteFooter';
import './style.css';
import logoSite from '../../assets/images/logo_header.png';

/** Estrutura de todas as páginas: cabeçalho, conteúdo e rodapé. */
const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme } = useContext(ThemeContext);
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  // Telas de visitante ocupam a largura toda
  const isShowcase = !user && ['/', '/login', '/register-user', '/forgot-password'].includes(location.pathname);

  return (
    <div className={`site-shell ${user ? 'has-nav' : ''} ${isShowcase ? 'showcase' : ''}`}>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-brand">
            <Image src={logoSite} alt="" width="72" height="40" />
            <span>SMART TWIN-IE</span>
          </Link>

          {user && <MainNav />}

          <div className="site-header-actions">
            <div className={`header-settings ${user ? 'in-menu-on-mobile' : ''}`}>
              <LanguageSwitcher />
              <ThemeToggleSwitch />
            </div>
            {user ? (
              <Dropdown align="end">
                <Dropdown.Toggle as="button" type="button" id="dropdown-user" className="avatar-dropdown-toggle" aria-label={t('navbar.account')}>
                  {user.avatarUrl ? (
                    <Image src={user.avatarUrl} alt="" roundedCircle className="navbar-avatar" />
                  ) : (
                    <span className="navbar-initial" aria-hidden="true">{(user.name || user.email || '?')[0].toUpperCase()}</span>
                  )}
                </Dropdown.Toggle>

                <Dropdown.Menu variant={theme} className="user-dropdown-menu">
                  <div className="dropdown-user-header">
                    <span className="dropdown-user-email">{user.email}</span>
                    <Badge bg="success" className="bg-opacity-10 text-success mt-1 small">
                      {user.role === 'admin' ? t('navbar.admin') : t('navbar.user')}
                    </Badge>
                  </div>

                  <Dropdown.Item onClick={() => navigate('/profile')} className="user-dropdown-item">
                    {t('navbar.profile')}
                  </Dropdown.Item>
                  <Dropdown.Item onClick={() => navigate('/change-password')} className="user-dropdown-item">
                    {t('navbar.change_password')}
                  </Dropdown.Item>

                  <Dropdown.Divider className="d-lg-none" />
                  <div className="user-dropdown-setting d-lg-none">
                    <span>{t('navbar.language')}</span>
                    <LanguageSwitcher />
                  </div>
                  <div className="user-dropdown-setting d-lg-none">
                    <span>{t('navbar.dark_mode')}</span>
                    <ThemeToggleSwitch />
                  </div>
                  <Dropdown.Divider />

                  <Dropdown.Item onClick={logout} className="user-dropdown-item logout-item">
                    {t('navbar.logout')}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            ) : (
              <Link to="/login" className="site-login-link">{t('navbar.login')}</Link>
            )}
          </div>
        </div>
      </header>

      <Container as="main" fluid className="site-main app-skin restyled">
        <Outlet />
      </Container>

      <SiteFooter />
    </div>
  );
};

export default Layout;
