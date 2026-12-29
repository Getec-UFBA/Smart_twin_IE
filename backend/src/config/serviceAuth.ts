// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import crypto from 'crypto';

// O processamento de um ortomosaico pode levar vários minutos; a assinatura expira depois disso.
const CALLBACK_TTL_MS = 6 * 60 * 60 * 1000;

// Usada só em desenvolvimento, quando AI_SERVICE_TOKEN não está configurado.
const localSigningKey = crypto.randomBytes(32).toString('hex');

function getServiceToken(): string | undefined {
  const token = process.env.AI_SERVICE_TOKEN?.trim();
  // K_SERVICE é definido pelo Cloud Run / Cloud Functions.
  if (!token && process.env.K_SERVICE) {
    throw new Error('AI_SERVICE_TOKEN não configurado.');
  }
  return token || undefined;
}

/** Cabeçalho que identifica o backend perante o serviço de IA. */
export function aiServiceHeaders(): Record<string, string> {
  const token = getServiceToken();
  return token ? { 'X-Service-Token': token } : {};
}

function sign(projectId: string, inspectionId: string, expiresAt: number): string {
  return crypto
    .createHmac('sha256', getServiceToken() || localSigningKey)
    .update(JSON.stringify([projectId, inspectionId, expiresAt]))
    .digest('hex');
}

/** Assinatura temporária, válida apenas para os callbacks de uma inspeção. */
export function createCallbackToken(projectId: string, inspectionId: string): string {
  const expiresAt = Date.now() + CALLBACK_TTL_MS;
  return `${expiresAt}.${sign(projectId, inspectionId, expiresAt)}`;
}

export function isValidCallbackToken(token: unknown, projectId: unknown, inspectionId: unknown): boolean {
  if (typeof token !== 'string' || typeof projectId !== 'string' || typeof inspectionId !== 'string') return false;

  const match = /^(\d+)\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;

  const expiresAt = Number(match[1]);
  if (expiresAt < Date.now()) return false;

  const expected = Buffer.from(sign(projectId, inspectionId, expiresAt), 'hex');
  return crypto.timingSafeEqual(Buffer.from(match[2], 'hex'), expected);
}
