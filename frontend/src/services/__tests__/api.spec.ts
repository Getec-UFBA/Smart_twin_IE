import { describe, it, expect, beforeEach, vi } from 'vitest';

const fakeAuth = vi.hoisted(() => ({ currentUser: null as any }));
vi.mock('../../config/firebase', () => ({ auth: fakeAuth }));

import api from '../api';

describe('Frontend API Service', () => {
  beforeEach(() => {
    fakeAuth.currentUser = null;
  });

  it('deve ter baseURL definida para a API', () => {
    expect(api.defaults.baseURL).toBeDefined();
  });

  const runInterceptor = () =>
    (api.interceptors.request as any).handlers[0].fulfilled({ headers: {} as Record<string, string> });

  it('deve pedir ao Firebase um token válido a cada requisição', async () => {
    const getIdToken = vi.fn().mockResolvedValueOnce('token-1').mockResolvedValueOnce('token-renovado');
    fakeAuth.currentUser = { getIdToken };

    expect((await runInterceptor()).headers.Authorization).toBe('Bearer token-1');
    expect((await runInterceptor()).headers.Authorization).toBe('Bearer token-renovado');
  });

  it('não deve enviar Authorization sem usuário logado', async () => {
    expect((await runInterceptor()).headers.Authorization).toBeUndefined();
  });
});
