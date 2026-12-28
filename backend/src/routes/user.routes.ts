import { asyncRouter } from './asyncRouter';
import UserController from '../controllers/UserController';
import { authenticateToken, authorizeRole } from '../middlewares/auth';

const userRoutes = asyncRouter();

// Finaliza o cadastro da própria conta (chamada pelo frontend após criar o usuário no Firebase Auth)
userRoutes.post('/', authenticateToken, UserController.create);

// Listar todos os usuários (todos os membros podem ver o perfil de todos)
userRoutes.get('/', authenticateToken, UserController.index);

// Gestão de acesso: exclusiva de administradores
userRoutes.post('/authorize', authenticateToken, authorizeRole(['admin']), UserController.authorize);
userRoutes.get('/authorized', authenticateToken, authorizeRole(['admin']), UserController.listAuthorized);

userRoutes.patch('/:id/role', authenticateToken, authorizeRole(['admin']), UserController.updateRole);

// Perfil de usuário por ID
userRoutes.get('/:id', authenticateToken, UserController.show);

export default userRoutes;
