// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { Request, Response } from 'express';
import UserService from '../services/UserService';
import { AuthRequest } from '../middlewares/auth';
import { errorMessage } from '../utils/errors';

/** Cadastro, listagem e papéis dos usuários. */
class UserController {
  public async create(req: AuthRequest, res: Response): Promise<Response> {
    const { name, company } = req.body;

    if (!req.userId || !req.userEmail) {
      return res.status(400).json({ message: 'A conta autenticada não possui um e-mail.' });
    }

    const userService = new UserService();

    try {
      const user = await userService.registerUser({
        // Identidade sempre do token verificado, nunca do corpo da requisição
        id: req.userId,
        email: req.userEmail,
        name,
        company,
      }, req.emailVerified === true);

      return res.status(201).json(user);
    } catch (error) {
      return res.status(400).json({ message: errorMessage(error) });
    }
  }

  /** Lista todos os usuários. Qualquer membro pode ver o perfil dos demais. */
  public async index(req: Request, res: Response): Promise<Response> {
    const userService = new UserService();
    try {
      const users = await userService.listUsers();
      return res.json(users);
    } catch (error) {
      return res.status(500).json({ message: errorMessage(error) });
    }
  }

  /** Perfil de um usuário. */
  public async show(req: Request, res: Response): Promise<Response> {
    const { id } = req.params;
    const userService = new UserService();
    try {
      const user = await userService.getUserProfile(id);
      if (!user) {
        return res.status(404).json({ message: 'Usuário não encontrado.' });
      }
      return res.json(user);
    } catch (error) {
      return res.status(500).json({ message: errorMessage(error) });
    }
  }

  /** Reserva um papel para um e-mail. Só administradores. */
  public async authorize(req: AuthRequest, res: Response): Promise<Response> {
    const { email, role } = req.body;
    if (typeof email !== 'string' || !email.trim() || (role !== undefined && role !== 'admin' && role !== 'user')) {
      return res.status(400).json({ message: 'Informe um e-mail e um papel válido (admin ou user).' });
    }
    const userService = new UserService();

    try {
      await userService.authorizeEmail(email, role);
      return res.status(200).json({ message: 'E-mail autorizado com sucesso.' });
    } catch (error) {
      return res.status(400).json({ message: errorMessage(error) });
    }
  }

  /** Promove ou rebaixa um usuário já cadastrado. Só administradores. */
  public async updateRole(req: AuthRequest, res: Response): Promise<Response> {
    const { id } = req.params;
    const { role } = req.body || {};

    if (role !== 'admin' && role !== 'user') {
      return res.status(400).json({ message: 'Papel inválido. Use admin ou user.' });
    }
    // Garante que sempre reste ao menos um administrador
    if (id === req.userId) {
      return res.status(400).json({ message: 'Você não pode alterar o seu próprio papel.' });
    }

    const updated = await new UserService().updateRole(id, role);
    if (!updated) return res.status(404).json({ message: 'Usuário não encontrado.' });

    console.log(`[UserController] ${req.userId} alterou o papel de ${id} para ${role}`);
    return res.json({ id, role });
  }

  public async listAuthorized(req: AuthRequest, res: Response): Promise<Response> {
    const userService = new UserService();
    try {
      const emails = await userService.listAuthorizedEmails();
      return res.json(emails);
    } catch (error) {
      return res.status(400).json({ message: errorMessage(error) });
    }
  }
}

export default new UserController();
