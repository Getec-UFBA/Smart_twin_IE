// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../config/firebase';
import { FaUser, FaBuilding, FaCheckCircle, FaExclamationCircle } from 'react-icons/fa';
import '../../components/AuthShell/style.css';
import './style.css';

/** Dados e foto de quem está logado. */
const Profile: React.FC = () => {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setCompany(user.company || '');
      setBio(user.bio || '');
      if (user.avatarUrl) {
        setAvatarUrl(user.avatarUrl);
      }
    }
  }, [user]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && user) {
      const file = e.target.files[0];
      setLoading(true);

      try {
        const storageRef = ref(storage, `avatars/${user.id}/${file.name}`);
        const snapshot = await uploadBytes(storageRef, file);
        const downloadUrl = await getDownloadURL(snapshot.ref);

        const response = await api.patch(`/profile/avatar`, {
          avatarUrl: downloadUrl
        });
        
        updateUser(response.data);
        setAvatarUrl(downloadUrl);
        setSuccess(t('profile.success_avatar'));
        setTimeout(() => setSuccess(null), 3000);
      } catch (err) {
        console.error(err);
        setError(t('profile.error_avatar'));
        setTimeout(() => setError(null), 3000);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const response = await api.put(`/profile/me`, { name, company, bio });
      updateUser(response.data);
      setSuccess(t('profile.success_profile'));
      setTimeout(() => setSuccess(null), 3000);
    } catch {
      setError(t('profile.error_profile'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="profile-page">
      <aside className="profile-id">
        <div className="profile-avatar">
          {avatarUrl ? <img src={avatarUrl} alt="" /> : <span aria-hidden="true">{(name || user?.email || '?')[0].toUpperCase()}</span>}
        </div>
        <h1>{name || t('profile.name_placeholder')}</h1>
        <p>{user?.email}</p>
        <span className="profile-role">{t(user?.role === 'admin' ? 'navbar.admin' : 'navbar.user')}</span>
        <label className="profile-avatar-button">
          {t('profile.change_photo')}
          <input type="file" accept="image/*" className="visually-hidden" onChange={handleAvatarChange} />
        </label>
        <Link to="/change-password">{t('navbar.change_password')}</Link>
      </aside>

      <div className="form-page">
        <h2>{t('profile.personal_info')}</h2>
        <form onSubmit={handleSubmit}>
          {error && <div className="status-alert error" role="alert"><FaExclamationCircle /> {error}</div>}
          {success && <div className="status-alert success" role="status"><FaCheckCircle /> {success}</div>}

          <div className="input-group-custom">
            <label htmlFor="name">{t('profile.full_name')}</label>
            <div className="input-wrapper">
              <FaUser className="input-icon" />
              <input id="name" type="text" placeholder={t('profile.name_placeholder')} value={name} onChange={e => setName(e.target.value)} />
            </div>
          </div>

          <div className="input-group-custom">
            <label htmlFor="company">{t('profile.company_label')}</label>
            <div className="input-wrapper">
              <FaBuilding className="input-icon" />
              <input id="company" type="text" placeholder={t('profile.company_placeholder')} value={company} onChange={e => setCompany(e.target.value)} />
            </div>
          </div>

          <div className="input-group-custom">
            <label htmlFor="bio">{t('profile.bio_label')}</label>
            <textarea id="bio" className="profile-bio" rows={5} placeholder={t('profile.bio_placeholder')} value={bio} onChange={e => setBio(e.target.value)} />
          </div>

          <button type="submit" className="form-submit" disabled={loading}>
            {t(loading ? 'profile.saving' : 'profile.save_button')}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
