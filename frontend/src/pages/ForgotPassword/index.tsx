// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../config/firebase';
import AuthShell from '../../components/AuthShell';
import { FaEnvelope, FaExclamationCircle } from 'react-icons/fa';
import tiles from '../../assets/images/ortho/tiles.webp';
import { errorDetails } from '../../services/errors';

/** Pedido do link para criar uma nova senha. */
const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess(true);
    } catch (err) {
      console.error(err);
      if (errorDetails(err).code === 'auth/user-not-found') {
        setError(t('forgot_password.error_email_not_found'));
      } else {
        setError("Erro ao enviar e-mail de recuperação. Verifique o endereço digitado.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthShell
        title={t('forgot_password.sent_title')}
        subtitle={<>{t('forgot_password.sent_text')} <strong>{email}</strong>. {t('forgot_password.sent_spam')}</>}
        photo={tiles}
      >
        <Link to="/login" className="form-submit">{t('forgot_password.go_to_login')}</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('forgot_password.title')} subtitle={t('forgot_password.lead')} photo={tiles}>
        <form onSubmit={handleSubmit}>
          {error && <div className="status-alert error" role="alert"><FaExclamationCircle /> {error}</div>}
          <div className="input-group-custom">
            <label htmlFor="email">{t('forgot_password.email_label')}</label>
            <div className="input-wrapper">
              <FaEnvelope className="input-icon" />
              <input 
                type="email" 
                id="email" 
                placeholder={t('forgot_password.email_placeholder')}
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                required 
              />
            </div>
          </div>
          <button type="submit" className="form-submit" disabled={loading}>
            {t(loading ? 'forgot_password.sending' : 'forgot_password.send')}
          </button>
        </form>
        <div className="form-links">
          <Link to="/login">{t('forgot_password.back_to_login')}</Link>
        </div>
    </AuthShell>
  );
};

export default ForgotPassword;
