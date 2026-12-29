import { asyncRouter } from './asyncRouter';
import ProfileController from '../controllers/ProfileController';
import { authenticateToken } from '../middlewares/auth';

const profileRouter = asyncRouter();
const profileController = new ProfileController();

// Exige autenticação em todas as rotas abaixo
profileRouter.use(authenticateToken);

profileRouter.get('/me', profileController.show);
profileRouter.put('/me', profileController.update);
profileRouter.patch('/avatar', profileController.updateAvatar);

export default profileRouter;
