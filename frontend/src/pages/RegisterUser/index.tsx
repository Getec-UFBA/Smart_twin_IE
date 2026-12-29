// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getSignUpAuth } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { errorDetails } from '../../services/errors';
import AuthShell from '../../components/AuthShell';
import PasswordInput from '../../components/PasswordInput';
import { FaUser, FaEnvelope, FaBuilding, FaExclamationCircle } from 'react-icons/fa';
import slab from '../../assets/images/ortho/slab.webp';

/** Criação de conta. */
const RegisterUser: React.FC = () => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [company, setCompany] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t('complete_registration.error_mismatch'));
      return;
    }

    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const signUpAuth = getSignUpAuth();
    try {
      const userCredential = await createUserWithEmailAndPassword(signUpAuth, cleanEmail, password);
      const user = userCredential.user;

      try {
        // UID, e-mail e papel são definidos pelo backend a partir do token
        await api.post('/users', {
          name: name.trim(),
          company: company.trim(),
        }, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });

        // Encerra só a sessão de cadastro
        await signOut(signUpAuth);

        if (currentUser) {
          alert('Usuário cadastrado com sucesso!');
          navigate('/usuarios');
        } else {
          alert('Cadastro realizado com sucesso! Faça login para acessar o sistema.');
          navigate('/login');
        }
      } catch (backendError) {
        // Sem perfil, a conta ficaria pela metade: remove para a pessoa poder tentar de novo
        await user.delete();
        setError(errorDetails(backendError).response?.data?.message || 'Erro ao realizar cadastro.');
      }
    } catch (firebaseError) {
      setError('Erro ao criar conta: ' + errorDetails(firebaseError).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t(currentUser ? 'users.new_user' : 'register_user.title')} subtitle={currentUser ? undefined : t('register_user.subtitle')} photo={slab}>
        <form onSubmit={handleSubmit}>
          {error && <div className="status-alert error" role="alert"><FaExclamationCircle /> {error}</div>}

          <div className="input-group-custom">
            <label htmlFor="name">{t('profile.full_name')}</label>
            <div className="input-wrapper">
              <FaUser className="input-icon" />
              <input 
                type="text" 
                id="name"
                placeholder={t('profile.name_placeholder')} 
                value={name} 
                onChange={e => setName(e.target.value)} 
                required 
              />
            </div>
          </div>

          <div className="input-group-custom">
            <label htmlFor="email">{t('login.email')}</label>
            <div className="input-wrapper">
              <FaEnvelope className="input-icon" />
              <input 
                type="email" 
                id="email"
                placeholder="seu@email.com" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                required 
              />
            </div>
          </div>

          <div className="input-group-custom">
            <label htmlFor="company">{t('profile.company_label')}</label>
            <div className="input-wrapper">
              <FaBuilding className="input-icon" />
              <input 
                type="text" 
                id="company"
                placeholder={t('profile.company_placeholder')} 
                value={company} 
                onChange={e => setCompany(e.target.value)} 
                required 
              />
            </div>
          </div>

          <PasswordInput
            id="password"
            label={t('login.password')}
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          <PasswordInput
            id="confirmPassword"
            label={t('complete_registration.confirm_password_label')}
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
          />

          <button type="submit" className="form-submit" disabled={loading}>
            {loading ? t('register_user.processing') : t('register_user.create')}
          </button>
        </form>
    </AuthShell>
  );
};

export default RegisterUser;
