// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { asyncRouter } from './asyncRouter';
import AuthController from '../controllers/AuthController';

const authRouter = asyncRouter();
const authController = new AuthController();

// O login é feito no frontend; aqui só se valida o token e se devolve o perfil
authRouter.post('/login', authController.login);

export default authRouter;
