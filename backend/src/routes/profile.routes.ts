// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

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
