// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { createContext, useContext } from 'react';

export interface IUser {
  id: string;
  email: string;
  role: 'admin' | 'user';
  name?: string;
  company?: string;
  bio?: string;
  avatarUrl?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

interface AuthContextData {
  user: IUser | null;
  token: string | null;
  loading: boolean;
  login(credentials: LoginCredentials): Promise<void>;
  logout(): void;
  updateUser(data: IUser): void;
}

export const AuthContext = createContext<AuthContextData>({} as AuthContextData);

/** Usuário logado e ações da conta. */
export function useAuth(): AuthContextData {
  const context = useContext(AuthContext);
  return context;
}
