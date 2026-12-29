// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import ImageProcessingService from '../ImageProcessingService';
import axios from 'axios';

vi.mock('axios');

describe('ImageProcessingService', () => {
  let service: ImageProcessingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ImageProcessingService();
  });

  describe('downloadFile', () => {
    it('deve baixar o arquivo do ai-service e retornar um Buffer', async () => {
      const mockData = Buffer.from('mock-image-content');
      vi.mocked(axios.get).mockResolvedValueOnce({
        data: mockData,
      });

      const result = await service.downloadFile('/outputs/test.jpg');

      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/outputs/test.jpg'),
        expect.objectContaining({ responseType: 'arraybuffer', maxRedirects: 0 })
      );
      expect(result).toBeInstanceOf(Buffer);
      expect(result.toString()).toBe('mock-image-content');
    });

    it.each(['@evil.example/x.tif', '//evil.example/outputs/x.tif', 'https://evil.example/outputs/x', '/outputs/../generate-pdf'])(
      'não deve acessar endereço fora de /outputs/ do ai-service: %s',
      async (url) => {
        await expect(service.downloadFile(url)).rejects.toThrow();
        expect(axios.get).not.toHaveBeenCalled();
      }
    );

    it('deve lançar erro amigável se a requisição ao ai-service falhar', async () => {
      vi.mocked(axios.get).mockRejectedValueOnce(new Error('Connection refused'));

      await expect(service.downloadFile('/outputs/test.jpg'))
        .rejects.toThrow('Failed to download file from Python service.');
    });
  });
});
