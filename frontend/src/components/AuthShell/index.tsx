// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import './style.css';

interface AuthShellProps {
  title: string;
  subtitle?: React.ReactNode;
  photo?: string;
  children: React.ReactNode;
}

/** Telas de conta: formulário e, para quem ainda não entrou, um trecho do ortomosaico ao lado. */
const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, photo, children }) => {
  const { user } = useAuth();
  const showPhoto = photo && !user;

  return (
    <div className={showPhoto ? 'auth-split' : user ? 'account-panel panel' : ''}>
      {showPhoto && <img className="auth-photo" src={photo} alt="" />}
      <div className="form-page">
        <h1>{title}</h1>
        {subtitle && <p className="page-lead">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
};

export default AuthShell;
