// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

/** Cabeçalho que identifica o backend perante o serviço de IA. */
export function aiServiceHeaders(): Record<string, string> {
  const token = process.env.AI_SERVICE_TOKEN?.trim();
  // K_SERVICE é definido pelo Cloud Run / Cloud Functions.
  if (!token && process.env.K_SERVICE) {
    throw new Error('AI_SERVICE_TOKEN não configurado.');
  }
  return token ? { 'X-Service-Token': token } : {};
}
