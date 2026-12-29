import React, { useContext } from 'react';
import { Container, Dropdown, Image, Badge } from 'react-bootstrap';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { ThemeContext } from '../../contexts/ThemeContext';
import ThemeToggleSwitch from '../ThemeToggleSwitch';
import LanguageSwitcher from '../LanguageSwitcher';
import MainNav from '../MainNav';
import { FaUserCircle, FaSignOutAlt, FaKey, FaUser } from 'react-icons/fa';
import './style.css';
import logoSite from '../../assets/images/logo_site (1).png';

const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme } = useContext(ThemeContext);
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  // A página do projeto tem visual próprio, já validado; as demais usam o visual padrão do site
  const isProjectPage = /^\/projetos\/[^/]+\/?$/.test(location.pathname);

  // Resultados, painel e revisão fazem parte do projeto: ficam como estavam
  const isInsideProject = /^\/(projetos\/.|review\/)/.test(location.pathname);
  // Telas de visitante ocupam a largura toda
  const isShowcase = !user && ['/', '/login', '/register-user', '/forgot-password'].includes(location.pathname);

  return (
    <div className={`site-shell ${user ? 'has-nav' : ''} ${isShowcase ? 'showcase' : ''}`}>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-brand">
            <Image src={logoSite} alt="" width="30" height="30" />
            <span>SMART TWIN-IE</span>
          </Link>

          {user && <MainNav />}

          <div className="site-header-actions">
            {user ? (
              <Dropdown align="end">
                <Dropdown.Toggle as="button" type="button" id="dropdown-user" className="avatar-dropdown-toggle" aria-label={t('navbar.account')}>
                  {user.avatarUrl ? (
                    <Image src={user.avatarUrl} alt="" roundedCircle className="navbar-avatar" />
                  ) : (
                    <FaUserCircle size={32} />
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
                    <FaUser /> {t('navbar.profile')}
                  </Dropdown.Item>
                  <Dropdown.Item onClick={() => navigate('/change-password')} className="user-dropdown-item">
                    <FaKey /> {t('navbar.change_password')}
                  </Dropdown.Item>

                  <Dropdown.Divider />
                  <div className="user-dropdown-setting">
                    <span>{t('navbar.language')}</span>
                    <LanguageSwitcher />
                  </div>
                  <div className="user-dropdown-setting">
                    <span>{t('navbar.dark_mode')}</span>
                    <ThemeToggleSwitch />
                  </div>
                  <Dropdown.Divider />

                  <Dropdown.Item onClick={logout} className="user-dropdown-item logout-item">
                    <FaSignOutAlt /> {t('navbar.logout')}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            ) : (
              <>
                <LanguageSwitcher />
                <ThemeToggleSwitch />
                <Link to="/login" className="site-login-link">{t('navbar.login')}</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <Container as="main" fluid={!isInsideProject} className={`site-main ${isProjectPage ? '' : 'app-skin'} ${isInsideProject ? '' : 'restyled'}`}>
        <Outlet />
      </Container>

      <footer className="site-footer">
        <Container className="site-footer-inner">
          <span><strong>SMART TWIN-IE</strong> · {t('footer.research_group')}</span>
          <span>GETEC | UFBA · v1.0.0</span>
        </Container>
      </footer>
    </div>
  );
};

export default Layout;
