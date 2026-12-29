// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import ImageProcessingService from '../ImageProcessingService';
import axios from 'axios';

vi.mock('axios');

describe('ImageProcessingService', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('envia a chave do serviço de IA', async () => {
    vi.stubEnv('AI_SERVICE_TOKEN', 'segredo');
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { message: 'ok' } });
    await new ImageProcessingService().switchModel('best');
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/switch-model/best'), { headers: { 'X-Service-Token': 'segredo' } });
  });

  it('em produção, não chama a IA sem a chave', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('AI_SERVICE_TOKEN', '');
    vi.stubEnv('K_SERVICE', 'api');
    await expect(new ImageProcessingService().switchModel('best')).rejects.toThrow();
    expect(axios.get).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
