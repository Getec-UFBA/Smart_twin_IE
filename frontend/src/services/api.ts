// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import axios from 'axios';
import { auth } from '../config/firebase';

const isDevelopment = import.meta.env.MODE === 'development';

// Em produção, o Firebase Hosting encaminha /api para as Functions.
// Localmente, o backend responde na porta 3001.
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
