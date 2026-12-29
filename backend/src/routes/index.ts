// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { Router } from 'express';
import { getApps } from 'firebase-admin/app';
import authRouter from './auth.routes';
import userRouter from './user.routes';
import profileRouter from './profile.routes';
import projectRouter from './project.routes';

const routes = Router();

routes.get('/debug-fb', (req, res) => {
  res.json({
    projectId: getApps()[0]?.options.credential ? getApps()[0]?.options.projectId : 'unknown',
    appsCount: getApps().length
  });
});

routes.use('/auth', authRouter);
routes.use('/users', userRouter);
routes.use('/profile', profileRouter);
routes.use('/projects', projectRouter);

export default routes;
