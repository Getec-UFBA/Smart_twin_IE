import axios from 'axios';
import { auth } from '../config/firebase';

// Detecta se estamos rodando localmente (Vite dev server) ou em produção
const isDevelopment = import.meta.env.MODE === 'development';

// No Firebase, as requisições para /api são redirecionadas para as Functions.
// Localmente, apontamos direto para a porta 3001 do backend standalone.
const API_URL = isDevelopment ? 'http://localhost:3001/api' : '/api';

const api = axios.create({
  baseURL: API_URL,
});

// O token do Firebase expira em 1 hora. getIdToken() devolve o atual e o renova quando necessário.
api.interceptors.request.use(async config => {
  if (auth.currentUser && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
  }
  return config;
});

export const isAxiosError = axios.isAxiosError;
export default api;
