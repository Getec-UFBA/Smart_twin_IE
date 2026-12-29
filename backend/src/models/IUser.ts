// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

export interface IUser {
  id: string;
  email: string;
  password?: string;
  role: 'admin' | 'user';
  securityQuestion?: string;
  /** Guardada com hash, nunca em texto. */
  securityAnswer?: string;
  name?: string;
  company?: string;
  bio?: string;
  avatarUrl?: string;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date | string | number;
  createdAt?: Date;
}
