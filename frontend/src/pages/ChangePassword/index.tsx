// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '../../config/firebase';
import AuthShell from '../../components/AuthShell';
import PasswordInput from '../../components/PasswordInput';
import { FaExclamationCircle, FaCheckCircle } from 'react-icons/fa';
import { errorDetails } from '../../services/errors';

/** Troca de senha de quem está logado. */
const ChangePassword: React.FC = () => {
  const { t } = useTranslation();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword !== confirmPassword) {
      setError(t('change_password.error_mismatch'));
      return;
    }

    const user = auth.currentUser;
    if (!user || !user.email) {
      setError("Usuário não autenticado.");
      return;
    }

    setLoading(true);
    try {
      // Firebase exige reautenticação para mudar a senha se o login não for recente
      const credential = EmailAuthProvider.credential(user.email, oldPassword);
      await reauthenticateWithCredential(user, credential);
      
      await updatePassword(user, newPassword);
      
      setSuccess(t('change_password.success_message'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      console.error(err);
      // O código depende da configuração do projeto no Firebase
      if (['auth/wrong-password', 'auth/invalid-credential'].includes(errorDetails(err).code || '')) {
        setError("A senha atual está incorreta.");
      } else {
        setError(t('change_password.error_change'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t('change_password.title')} subtitle={t('change_password.subtitle')}>
        <form onSubmit={handleSubmit}>
          {error && <div className="status-alert error" role="alert"><FaExclamationCircle /> {error}</div>}
          {success && <div className="status-alert success" role="status"><FaCheckCircle /> {success}</div>}

          <PasswordInput
            id="oldPassword"
            name="oldPassword"
            label={t('change_password.old_password_label')}
            value={oldPassword}
            onChange={e => setOldPassword(e.target.value)}
            required
          />

          <PasswordInput
            id="newPassword"
            name="newPassword"
            label={t('change_password.new_password_label')}
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            required
          />

          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            label={t('change_password.confirm_password_label')}
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
          />

          <button type="submit" className="form-submit" disabled={loading}>
            {loading ? t('change_password.changing') : t('change_password.submit_button')}
          </button>
        </form>
    </AuthShell>
  );
};

export default ChangePassword;
