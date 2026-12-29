// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Modal, Button, Badge } from 'react-bootstrap';
import { 
  FaUserShield, 
  FaUser, 
  FaEnvelope, 
  FaBuilding, 
  FaSearch, 
  FaCalendarAlt, 
  FaThLarge, 
  FaList, 
  FaUserPlus, 
  FaInfoCircle, 
  FaEdit, 
  FaIdBadge
} from 'react-icons/fa';
import api, { isAxiosError } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';
import './style.css';

interface UserProfile {
  id: string;
  name?: string;
  email: string;
  company?: string;
  bio?: string;
  avatarUrl?: string;
  role: 'admin' | 'user';
  createdAt?: any;
}

/** Usuários da plataforma. Administradores também mudam papéis. */
const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [confirmingRole, setConfirmingRole] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  const closeProfile = () => {
    setSelectedUser(null);
    setConfirmingRole(false);
    setRoleError(null);
  };

  const handleChangeRole = async () => {
    if (!selectedUser) return;
    const { id } = selectedUser;
    const role = selectedUser.role === 'admin' ? 'user' : 'admin';
    setSavingRole(true);
    setRoleError(null);
    try {
      await api.patch(`/users/${id}/role`, { role });
      setUsers(prev => prev.map(u => (u.id === id ? { ...u, role } : u)));
      setSelectedUser(prev => (prev?.id === id ? { ...prev, role } : prev));
      setConfirmingRole(false);
    } catch (err) {
      const message = isAxiosError(err) ? err.response?.data?.message : undefined;
      setRoleError(message || t('users.role_error', 'Não foi possível alterar o papel. Tente novamente.'));
    } finally {
      setSavingRole(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/users');
      if (Array.isArray(response.data)) {
        setUsers(response.data);
        setLoading(false);
        return;
      }
    } catch (apiError) {
      console.warn('Falha na API /users, tentando Firestore diretamente:', apiError);
    }

    // Se a API falhar, tenta direto no Firestore
    try {
      const snapshot = await getDocs(collection(db, 'users'));
      const firestoreUsers: UserProfile[] = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data.name,
          email: data.email || '',
          company: data.company,
          bio: data.bio,
          avatarUrl: data.avatarUrl,
          role: data.role || 'user',
          createdAt: data.createdAt
        };
      });
      setUsers(firestoreUsers);
    } catch (fsError) {
      console.error('Erro ao buscar usuários do Firestore:', fsError);
      setError('Não foi possível carregar a lista de usuários.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch = !term || 
        (u.name && u.name.toLowerCase().includes(term)) ||
        (u.email && u.email.toLowerCase().includes(term)) ||
        (u.company && u.company.toLowerCase().includes(term));
      return matchesRole && matchesSearch;
    });
  }, [users, searchTerm, roleFilter]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter(u => u.role === 'admin').length;
    const members = users.filter(u => u.role !== 'admin').length;
    return { total, admins, members };
  }, [users]);

  const formatDate = (dateVal: any) => {
    if (!dateVal) return '---';
    try {
      if (dateVal._seconds) {
        return new Date(dateVal._seconds * 1000).toLocaleDateString();
      }
      if (dateVal.seconds) {
        return new Date(dateVal.seconds * 1000).toLocaleDateString();
      }
      return new Date(dateVal).toLocaleDateString();
    } catch {
      return '---';
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{t('users.title', 'Usuários')}</h1>
          <p className="page-lead">{t('users.subtitle', 'Quem usa a plataforma e o que cada pessoa pode fazer.')}</p>
        </div>
        {isAdmin && (
          <Button onClick={() => navigate('/register-user')}>
            <FaUserPlus className="me-2" aria-hidden="true" />{t('users.new_user', 'Cadastrar usuário')}
          </Button>
        )}
      </div>

      <div className="list-tools">
        <label className="list-search">
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            aria-label={t('users.search_placeholder', 'Buscar por nome, e-mail ou empresa...')}
            placeholder={t('users.search_placeholder', 'Buscar por nome, e-mail ou empresa...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </label>
        <div className="list-filters" role="group">
          <button type="button" aria-pressed={roleFilter === 'all'} onClick={() => setRoleFilter('all')}>
            {t('users.filter_all', 'Todos')} ({stats.total})
          </button>
          <button type="button" aria-pressed={roleFilter === 'admin'} onClick={() => setRoleFilter('admin')}>
            {t('users.filter_admin', 'Administradores')} ({stats.admins})
          </button>
          <button type="button" aria-pressed={roleFilter === 'user'} onClick={() => setRoleFilter('user')}>
            {t('users.filter_user', 'Usuários')} ({stats.members})
          </button>
        </div>
        <div className="users-view">
          <button type="button" className="icon-button" aria-pressed={viewMode === 'cards'} aria-label={t('users.cards_view', 'Cards')} title={t('users.cards_view', 'Cards')} onClick={() => setViewMode('cards')}>
            <FaThLarge aria-hidden="true" />
          </button>
          <button type="button" className="icon-button" aria-pressed={viewMode === 'table'} aria-label={t('users.table_view', 'Tabela')} title={t('users.table_view', 'Tabela')} onClick={() => setViewMode('table')}>
            <FaList aria-hidden="true" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="users-loading">
          <div className="spinner-border text-primary" role="status"></div>
          <p>Carregando usuários...</p>
        </div>
      ) : error ? (
        <div className="alert alert-danger d-flex align-items-center gap-2">
          <FaInfoCircle /> {error}
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="empty-note">
          <h2>{t('users.no_users_found', 'Nenhum usuário encontrado')}</h2>
          <p className="text-muted">Tente ajustar seus termos de busca ou filtros.</p>
        </div>
      ) : viewMode === 'cards' ? (
        /* Em cards */
        <div className="user-cards-grid">
          {filteredUsers.map((u) => {
            const isSelf = currentUser?.id === u.id;
            return (
              <div 
                key={u.id} 
                className={`user-profile-card ${isSelf ? 'is-self' : ''}`}
                onClick={() => setSelectedUser(u)}
              >
                <div className="user-card-body">
                  <div className="avatar-section">
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt={u.name || u.email} className="user-card-avatar" />
                    ) : (
                      <div className="avatar-placeholder">
                        {(u.name ? u.name[0] : u.email[0]).toUpperCase()}
                      </div>
                    )}
                    <span className={`role-badge ${u.role}`}>
                      {u.role === 'admin' ? t('register_user.admin_option', 'Administrador') : t('register_user.user_option', 'Usuário')}
                    </span>
                  </div>

                  <h3 className="user-card-name">
                    {u.name || u.email.split('@')[0]}
                    {isSelf && <span className="self-badge">(Você)</span>}
                  </h3>

                  <div className="user-card-info-list">
                    <div className="info-row" title={u.email}>
                      <FaEnvelope className="info-icon" />
                      <span className="truncate">{u.email}</span>
                    </div>

                    <div className="info-row" title={u.company || 'Não informada'}>
                      <FaBuilding className="info-icon" />
                      <span className="truncate">{u.company || 'Empresa não informada'}</span>
                    </div>

                    <div className="info-row">
                      <FaCalendarAlt className="info-icon" />
                      <span>{formatDate(u.createdAt)}</span>
                    </div>
                  </div>

                  {u.bio && (
                    <p className="user-card-bio" title={u.bio}>
                      {u.bio}
                    </p>
                  )}

                  <div className="user-card-footer">
                    <Button 
                      variant="outline-primary" 
                      size="sm" 
                      className="w-100 view-profile-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedUser(u);
                      }}
                    >
                      <FaUser /> {t('users.view_profile', 'Ver Perfil')}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Em tabela */
        <div>
          <div className="table-responsive">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>E-mail</th>
                  <th>Empresa</th>
                  <th>Nível de Acesso</th>
                  <th>Cadastro</th>
                  <th className="text-end">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="clickable-row" onClick={() => setSelectedUser(u)}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          {u.avatarUrl ? (
                            <img src={u.avatarUrl} alt={u.name || u.email} className="table-avatar" />
                          ) : (
                            <div className="table-avatar-placeholder">
                              {(u.name ? u.name[0] : u.email[0]).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="fw-semibold">
                              {u.name || u.email.split('@')[0]}
                            </span>
                            {isSelf && <Badge bg="primary" className="ms-2">Você</Badge>}
                          </div>
                        </div>
                      </td>
                      <td className="users-cell">{u.email}</td>
                      <td className="users-cell">{u.company || '---'}</td>
                      <td>
                        <span className={`role-badge ${u.role}`}>
                          {u.role === 'admin' ? t('register_user.admin_option', 'Administrador') : t('register_user.user_option', 'Usuário')}
                        </span>
                      </td>
                      <td className="users-cell">{formatDate(u.createdAt)}</td>
                      <td className="text-end">
                        <Button 
                          variant="outline-primary" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUser(u);
                          }}
                        >
                          <FaUser className="me-1" /> {t('users.view_profile', 'Ver Perfil')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Janela do perfil */}
      <Modal 
        show={!!selectedUser} 
        onHide={closeProfile} 
        centered
        className="user-profile-modal"
      >
        {selectedUser && (
          <>
            <Modal.Header closeButton className="border-0 pb-0">
              <Modal.Title className="fs-5 text-secondary">
                {t('users.profile_details', 'Perfil do Usuário')}
              </Modal.Title>
            </Modal.Header>
            <Modal.Body className="pt-2 px-4 pb-4">
              <div className="modal-profile-header">
                <div className="modal-avatar-wrapper">
                  {selectedUser.avatarUrl ? (
                    <img src={selectedUser.avatarUrl} alt={selectedUser.name || selectedUser.email} className="modal-avatar" />
                  ) : (
                    <div className="modal-avatar-placeholder">
                      {(selectedUser.name ? selectedUser.name[0] : selectedUser.email[0]).toUpperCase()}
                    </div>
                  )}
                </div>
                <h3 className="modal-user-name mb-1">
                  {selectedUser.name || selectedUser.email.split('@')[0]}
                </h3>
                <span className={`role-badge ${selectedUser.role} mb-2`}>
                  {selectedUser.role === 'admin' ? t('register_user.admin_option', 'Administrador') : t('register_user.user_option', 'Usuário')}
                </span>
                {currentUser?.id === selectedUser.id && (
                  <Badge bg="success" className="bg-opacity-10 text-success border border-success border-opacity-25 px-2 py-1">
                    Seu Perfil Atual
                  </Badge>
                )}
              </div>

              <div className="modal-profile-details mt-4">
                <div className="detail-item">
                  <div className="detail-icon"><FaEnvelope /></div>
                  <div className="detail-content">
                    <label>{t('login.email', 'E-mail')}</label>
                    <p>{selectedUser.email}</p>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon"><FaBuilding /></div>
                  <div className="detail-content">
                    <label>{t('users.company', 'Empresa / Instituição')}</label>
                    <p>{selectedUser.company || 'Não informada'}</p>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon"><FaCalendarAlt /></div>
                  <div className="detail-content">
                    <label>{t('users.member_since', 'Membro desde')}</label>
                    <p>{formatDate(selectedUser.createdAt)}</p>
                  </div>
                </div>

                <div className="detail-item">
                  <div className="detail-icon"><FaIdBadge /></div>
                  <div className="detail-content">
                    <label>UID (Identificador)</label>
                    <p className="font-monospace small text-muted text-break">{selectedUser.id}</p>
                  </div>
                </div>

                <div className="detail-bio-box mt-3">
                  <label className="fw-semibold text-secondary small mb-1">
                    {t('users.bio', 'Biografia / Sobre')}
                  </label>
                  <p className="bio-text">
                    {selectedUser.bio || <span className="text-muted italic">{t('users.no_bio', 'Nenhuma biografia informada.')}</span>}
                  </p>
                </div>
              </div>

              {confirmingRole && (
                <div className="alert alert-warning mt-4 mb-0" role="alertdialog" aria-labelledby="role-confirm-text">
                  <p id="role-confirm-text" className="mb-3">
                    {selectedUser.role === 'admin'
                      ? t('users.demote_confirm', 'Esta pessoa deixará de poder excluir dados e gerenciar usuários.')
                      : t('users.promote_confirm', 'Esta pessoa poderá excluir projetos e arquivos e gerenciar outros usuários.')}
                  </p>
                  <div className="d-flex gap-2">
                    <Button
                      size="sm"
                      variant={selectedUser.role === 'admin' ? 'danger' : 'primary'}
                      onClick={handleChangeRole}
                      disabled={savingRole}
                    >
                      {savingRole ? t('users.saving', 'Salvando...') : t('users.confirm', 'Confirmar')}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setConfirmingRole(false)} disabled={savingRole}>
                      {t('users.cancel', 'Cancelar')}
                    </Button>
                  </div>
                </div>
              )}
              {roleError && <div className="alert alert-danger mt-3 mb-0" role="alert">{roleError}</div>}
            </Modal.Body>
            <Modal.Footer className="border-0 pt-0 px-4 pb-4 d-flex justify-content-between">
              {currentUser?.id === selectedUser.id ? (
                <Button 
                  variant="primary" 
                  className="d-flex align-items-center gap-2"
                  onClick={() => {
                    closeProfile();
                    navigate('/profile');
                  }}
                >
                  <FaEdit /> {t('users.edit_my_profile', 'Editar Meu Perfil')}
                </Button>
              ) : isAdmin && !confirmingRole ? (
                <Button
                  variant={selectedUser.role === 'admin' ? 'outline-danger' : 'primary'}
                  className="d-flex align-items-center gap-2"
                  onClick={() => setConfirmingRole(true)}
                >
                  <FaUserShield />
                  {selectedUser.role === 'admin'
                    ? t('users.demote', 'Remover administrador')
                    : t('users.promote', 'Tornar administrador')}
                </Button>
              ) : (
                <div></div>
              )}
              <Button variant="secondary" onClick={closeProfile}>
                Fechar
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
};

export default AdminDashboard;
