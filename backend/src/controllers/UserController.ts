import { Request, Response } from 'express';
import UserService from '../services/UserService';
import { AuthRequest } from '../middlewares/auth';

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
      });

      return res.status(201).json(user);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  }

  // Listar todos os usuários da plataforma (todos podem ver o perfil de todos)
  public async index(req: Request, res: Response): Promise<Response> {
    const userService = new UserService();
    try {
      const users = await userService.listUsers();
      return res.json(users);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  }

  // Visualizar perfil detalhado de um usuário
  public async show(req: Request, res: Response): Promise<Response> {
    const { id } = req.params;
    const userService = new UserService();
    try {
      const user = await userService.getUserProfile(id);
      if (!user) {
        return res.status(404).json({ message: 'Usuário não encontrado.' });
      }
      return res.json(user);
    } catch (error: any) {
      return res.status(500).json({ message: error.message });
    }
  }

  // Método para o Admin autorizar um novo e-mail
  public async authorize(req: AuthRequest, res: Response): Promise<Response> {
    const { email, role } = req.body;
    if (typeof email !== 'string' || !email.trim() || (role !== undefined && role !== 'admin' && role !== 'user')) {
      return res.status(400).json({ message: 'Informe um e-mail e um papel válido (admin ou user).' });
    }
    const userService = new UserService();

    try {
      await userService.authorizeEmail(email, role);
      return res.status(200).json({ message: 'E-mail autorizado com sucesso.' });
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  }

  public async listAuthorized(req: AuthRequest, res: Response): Promise<Response> {
    const userService = new UserService();
    try {
      const emails = await userService.listAuthorizedEmails();
      return res.json(emails);
    } catch (error: any) {
      return res.status(400).json({ message: error.message });
    }
  }
}

export default new UserController();
