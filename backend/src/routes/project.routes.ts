// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { asyncRouter } from './asyncRouter';
import { validate as isUuid } from 'uuid';
import ProjectController from '../controllers/ProjectController';
import { aiLimiter, reportLimiter } from '../middlewares/rateLimit';
import { authenticateToken, authenticateAiCallback, authorizeRole } from '../middlewares/auth';

const projectRouter = asyncRouter();
const projectController = new ProjectController();

// Chamadas pelo serviço de IA, com assinatura temporária
projectRouter.post('/ortho-callback', authenticateAiCallback, projectController.handleOrthoCallback);
projectRouter.post('/ortho-status', authenticateAiCallback, projectController.handleOrthoStatus);

// Exige autenticação em todas as rotas abaixo.
// Membros criam e editam; só administradores excluem.
projectRouter.use(authenticateToken);

// Os IDs viram nomes de pasta e arquivo no servidor: só aceita UUID
for (const param of ['reviewId', 'imageId']) {
  projectRouter.param(param, (_req, res, next, value) =>
    isUuid(value) ? next() : res.status(400).json({ error: 'Identificador inválido.' })
  );
}

projectRouter.get('/', projectController.index);
projectRouter.get('/:id', projectController.show);
projectRouter.put('/:id', authorizeRole(['admin', 'user']), projectController.update);
projectRouter.delete('/:id', authorizeRole(['admin']), projectController.delete);

// Análise por IA (upload lido com o Busboy)
projectRouter.post(
  '/process-images',
  aiLimiter,
  projectController.processImagesForResults
);

projectRouter.post(
  '/process-ortho',
  aiLimiter,
  projectController.processOrthoForResults
);

// Revisão de imagens antes de salvar na inspeção
projectRouter.get(
  '/review/:reviewId',
  projectController.getReview
);

projectRouter.get(
  '/review/:reviewId/images/:imageId',
  projectController.getReviewImage
);

projectRouter.post(
  '/review/:reviewId/save',
  projectController.saveReview
);

// Inspeções
projectRouter.post(
  '/:projectId/inspections',
  authorizeRole(['admin', 'user']),
  projectController.createInspection
);

projectRouter.put(
  '/:projectId/inspections/:inspectionId',
  authorizeRole(['admin', 'user']),
  projectController.updateInspection
);

projectRouter.delete(
  '/:projectId/inspections/:inspectionId',
  authorizeRole(['admin']),
  projectController.deleteInspection
);

projectRouter.delete(
  '/:projectId/inspections/:inspectionId/images/:imageName',
  authorizeRole(['admin']),
  projectController.deleteImageFromInspection
);

projectRouter.delete(
  '/:projectId/inspections/:inspectionId/ortho/:orthoName',
  authorizeRole(['admin']),
  projectController.deleteOrthoFromInspection
);

// Fotos enviadas pela Biblioteca: só guarda, sem passar pela IA
projectRouter.post(
  '/:projectId/inspections/:inspectionId/images',
  projectController.addImages
);

projectRouter.post(
  '/:projectId/inspections/:inspectionId/save-image',
  authorizeRole(['admin', 'user']),
  projectController.saveImageToInspection
);

// Manutenção das anomalias
projectRouter.patch(
  '/:projectId/inspections/:inspectionId/detections',
  authorizeRole(['admin', 'user']),
  projectController.updateDetectionMaintenance
);

// Laudo em PDF
projectRouter.get(
  '/:projectId/report/pdf/inspections/:inspectionId',
  reportLimiter,
  projectController.generateInspectionPdfReport
);

projectRouter.post(
  '/',
  authorizeRole(['admin', 'user']),
  projectController.create
);

// Biblioteca: arquivos CAD
projectRouter.post('/:projectId/library/cad', projectController.addCadFile);
projectRouter.delete('/:projectId/library/cad/:fileId', authorizeRole(['admin']), projectController.deleteCadFile);

// Biblioteca: modelos BIM
projectRouter.post('/:projectId/library/bim', projectController.addBimFile);
projectRouter.delete('/:projectId/library/bim/:fileId', authorizeRole(['admin']), projectController.deleteBimFile);

// Biblioteca: documentos extras
projectRouter.post('/:projectId/library/extra', projectController.addExtraFile);
projectRouter.delete('/:projectId/library/extra/:fileId', authorizeRole(['admin']), projectController.deleteExtraFile);

// Biblioteca: levantamentos fotogramétricos, em lotes por data
projectRouter.post('/:projectId/library/photogrammetry', projectController.createPhotogrammetryBatch);
projectRouter.put('/:projectId/library/photogrammetry/:batchId', projectController.updatePhotogrammetryBatch);
projectRouter.post('/:projectId/library/photogrammetry/:batchId/files', projectController.addFilesToPhotogrammetryBatch);
projectRouter.delete('/:projectId/library/photogrammetry/:batchId', authorizeRole(['admin']), projectController.deletePhotogrammetryBatch);
projectRouter.delete('/:projectId/library/photogrammetry/:batchId/files/:fileId', authorizeRole(['admin']), projectController.deletePhotogrammetryFile);

export default projectRouter;