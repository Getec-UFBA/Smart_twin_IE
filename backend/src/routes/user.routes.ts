// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { asyncRouter } from './asyncRouter';
import UserController from '../controllers/UserController';
import { authenticateToken, authorizeRole } from '../middlewares/auth';

const userRoutes = asyncRouter();

// Conclui o cadastro da própria conta, já criada no Firebase Auth pelo frontend
userRoutes.post('/', authenticateToken, UserController.create);

// Qualquer membro pode ver o perfil dos demais
userRoutes.get('/', authenticateToken, UserController.index);

// Gestão de acesso: exclusiva de administradores
userRoutes.post('/authorize', authenticateToken, authorizeRole(['admin']), UserController.authorize);
userRoutes.get('/authorized', authenticateToken, authorizeRole(['admin']), UserController.listAuthorized);

userRoutes.patch('/:id/role', authenticateToken, authorizeRole(['admin']), UserController.updateRole);

userRoutes.get('/:id', authenticateToken, UserController.show);

export default userRoutes;
