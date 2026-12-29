// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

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

  it('deve respeitar um token informado na própria requisição', async () => {
    fakeAuth.currentUser = { getIdToken: async () => 'token-do-admin' };
    const { fulfilled } = (api.interceptors.request as any).handlers[0];
    const config = await fulfilled({ headers: { Authorization: 'Bearer token-da-conta-nova' } });
    expect(config.headers.Authorization).toBe('Bearer token-da-conta-nova');
  });

  it('não deve enviar Authorization sem usuário logado', async () => {
    expect((await runInterceptor()).headers.Authorization).toBeUndefined();
  });
});
