// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { rateLimit } from 'express-rate-limit';
import { AuthRequest } from './auth';

// Por usuário, não por IP: na universidade muitas pessoas saem pelo mesmo endereço.
// A contagem fica na memória de cada instância, então o limite é aproximado em produção.
const perUser = (limit: number) => rateLimit({
  windowMs: 60 * 1000,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => (req as AuthRequest).userId as string,
  message: { error: 'Muitas solicitações em pouco tempo. Aguarde um minuto e tente novamente.' },
});

export const aiLimiter = perUser(60);
export const reportLimiter = perUser(10);
