// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { Request, Response } from 'express';
import AuthService from '../services/AuthService';
import { errorMessage } from '../utils/errors';

/** Validação da sessão iniciada no frontend. */
class AuthController {
  /**
   * Valida o token do Firebase e devolve o perfil completo.
   * O login em si é feito no frontend; esta rota é opcional.
   */
  public async login(req: Request, res: Response): Promise<Response> {
    const { token } = req.body;
    const authService = new AuthService();

    try {
      const { user } = await authService.verifyToken({ idToken: token });
      return res.json({ token, user });
    } catch (error) {
      return res.status(401).json({ error: errorMessage(error) });
    }
  }
}

export default AuthController;
