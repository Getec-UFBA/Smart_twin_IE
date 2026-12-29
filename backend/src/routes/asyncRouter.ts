// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { Router, RequestHandler } from 'express';

/**
 * Router cujos handlers async encaminham erros ao Express.
 * O Express 4 não faz isso: uma rejeição não tratada derruba o processo.
 */
export function asyncRouter(): Router {
  const router = Router();
  const wrap = (handler: RequestHandler): RequestHandler => (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };

  for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
    const register = router[method].bind(router) as (path: string, ...handlers: RequestHandler[]) => Router;
    Object.assign(router, {
      [method]: (path: string, ...handlers: RequestHandler[]) => register(path, ...handlers.map(wrap)),
    });
  }
  return router;
}
