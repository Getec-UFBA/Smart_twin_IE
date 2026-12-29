// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import axios from 'axios';
import FormData from 'form-data';
import sharp from 'sharp';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { aiServiceHeaders } from '../config/serviceAuth';

interface IDetection {
  class_name: string;
  confidence: number;
  box: { x1: number; y1: number; x2: number; y2: number };
}

interface IProcessImageResponse {
  processed_image_base64: string;
  detections: IDetection[];
}

/** Cliente HTTP do serviço de IA. */
class ImageProcessingService {
  private pythonServiceUrl: string;

  constructor() {
    this.pythonServiceUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8001';
    if (this.pythonServiceUrl.includes('localhost') && process.env.NODE_ENV === 'production') {
      console.warn('[ImageProcessingService] AVISO: PYTHON_SERVICE_URL parece estar apontando para localhost em produção!');
    }
  }

  private async resizeImageIfNeeded(imagePath: string): Promise<string> {
    const optimizedPath = `${imagePath}_optimized.jpg`;
    try {
      const image = sharp(imagePath);
      const metadata = await image.metadata();

      if (metadata.width && metadata.width > 1600) {
        console.log(`[ImageProcessingService] Redimensionando imagem de ${metadata.width}px para 1600px`);
        await image
          .resize(1600, null, { withoutEnlargement: true })
          .jpeg({ quality: 75 })
          .toFile(optimizedPath);
        return optimizedPath;
      }
      
      return imagePath;
    } catch (error) {
      console.error('[ImageProcessingService] Erro ao otimizar imagem:', error);
      return imagePath;
    }
  }

  public async processImage(imagePath: string, retryCount = 0): Promise<IProcessImageResponse> {
    const MAX_RETRIES = 2;
    let currentImagePath = imagePath;
    let isOptimized = false;

    try {
      if (retryCount === 0) {
        const resizedPath = await this.resizeImageIfNeeded(imagePath);
        if (resizedPath !== imagePath) {
          currentImagePath = resizedPath;
          isOptimized = true;
        }
      }

      const formData = new FormData();
      formData.append('file', fsSync.createReadStream(currentImagePath), {
        filename: path.basename(currentImagePath),
      });

      const response = await axios.post<IProcessImageResponse>(`${this.pythonServiceUrl}/process-image/`, formData, {
        headers: {
          ...formData.getHeaders(),
          ...aiServiceHeaders(),
        },
        timeout: 120000,
      });

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && (error.response?.status === 503 || error.code === 'ECONNABORTED') && retryCount < MAX_RETRIES) {
        console.warn(`[ImageProcessingService] IA Service instável (Status ${error.response?.status}). Tentativa ${retryCount + 1}/${MAX_RETRIES}...`);
        await new Promise(resolve => setTimeout(resolve, 3000 * (retryCount + 1)));
        return this.processImage(imagePath, retryCount + 1);
      }

      console.error('Error processing image with Python service:', error);
      throw new Error('Failed to process image with Python service.');
    } finally {
      if (isOptimized && currentImagePath !== imagePath) {
        await fs.unlink(currentImagePath).catch(() => {});
      }
    }
  }

  public async switchModel(modelName: 'best' | 'last'): Promise<string> {
    try {
      const response = await axios.get(`${this.pythonServiceUrl}/switch-model/${modelName}`, { headers: aiServiceHeaders() });
      return response.data.message;
    } catch (error) {
      console.error('Error switching model with Python service:', error);
      throw new Error('Failed to switch model with Python service.');
    }
  }
}

export default ImageProcessingService;
