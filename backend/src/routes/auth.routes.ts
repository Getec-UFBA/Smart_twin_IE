import { asyncRouter } from './asyncRouter';
import AuthController from '../controllers/AuthController';

const authRouter = asyncRouter();
const authController = new AuthController();

// O login é feito no frontend; aqui só se valida o token e se devolve o perfil
authRouter.post('/login', authController.login);

export default authRouter;
