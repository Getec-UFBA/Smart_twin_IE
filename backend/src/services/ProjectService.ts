// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import crypto from 'crypto';
import { storage } from '../config/firebase';
import ProjectRepository from '../repositories/ProjectRepository';
import { IProject, IOAE, IInspection, IInspectionReportInfo, IDetection, IImage, IOrthoResult, ILibraryFile, IPhotogrammetryBatch } from '../models/IProject';

interface ICreateRequest {
  userId: string;
  name: string;
  address: string;
  type: string;
  responsible: string;
  // Chegam como texto JSON quando o envio é por formulário
  modules?: IProject['modules'] | string;
  oaeData?: Array<{ name: string }> | string;
  // O frontend envia os arquivos direto ao Storage; aqui chegam só os links
  coverImageUrl?: string;
  bimModelUrl?: string;
  oaeBimModelUrls?: string[];
  buildingYear?: string;
  builtArea?: string;
  facadeTypology?: string;
  roofTypology?: string;
  buildingAcronym?: string;
  unitDirector?: string;
  onlyLibrary?: boolean;
}

export interface IUpdateRequest {
  projectId: string;
  data: Partial<IProject>;
}

interface ICreateInspectionRequest {
  projectId: string;
  inspectionType: string;
  inspectionObjective: string;
  inspectionDate: string;
  inspectionResponsible: string;
  isPast?: boolean;
  reportInfo?: IInspectionReportInfo;
}

interface ISaveImageToInspectionRequest {
  projectId: string;
  inspectionId: string;
  imageData: string;
  detections: IDetection[];
}

export interface ISaveReviewedImageRequest {
  projectId: string;
  inspectionId: string;
  base64Data: string;
  detections: IDetection[];
  originalFileName: string;
  /** MD5 do arquivo enviado, antes das marcações da IA. */
  originalHash: string;
}

/** Regras de projetos, inspeções e Biblioteca, incluindo os arquivos no Storage. */
class ProjectService {
  private projectRepository = new ProjectRepository();
  public readonly bucket = storage.bucket();

  public async create({ 
    userId, 
    name, 
    address, 
    type, 
    responsible, 
    modules, 
    oaeData, 
    coverImageUrl,
    bimModelUrl,
    oaeBimModelUrls,
    buildingYear, 
    builtArea,    
    facadeTypology, 
    roofTypology,  
    buildingAcronym, 
    unitDirector,
    onlyLibrary
  }: ICreateRequest): Promise<IProject> {
    const parsedModules = typeof modules === 'string' ? JSON.parse(modules) : (modules || { progress: true, security: true, maintenance: true });
    const parsedOaes: Array<{ name: string }> = oaeData ? (typeof oaeData === 'string' ? JSON.parse(oaeData) : oaeData) : [];

    const oaeWithFiles: IOAE[] = parsedOaes.map((oae, index) => {
      const oaeUrl = oaeBimModelUrls ? oaeBimModelUrls[index] : '';
      if (!oaeUrl) {
        throw new Error(`URL do modelo BIM não encontrada para a OAE: ${oae.name}`);
      }
      return {
        id: uuidv4(),
        name: oae.name,
        bimModelUrl: oaeUrl,
      };
    });

    const newProject: IProject = {
      id: uuidv4(),
      userId,
      name,
      address,
      type,
      responsible,
      coverImageUrl: coverImageUrl || '',
      bimModelUrl: bimModelUrl || '',
      modules: parsedModules,
      oae: oaeWithFiles,
    };

    newProject.buildingYear = buildingYear;
    newProject.builtArea = builtArea;
    newProject.facadeTypology = facadeTypology;
    newProject.roofTypology = roofTypology;
    newProject.buildingAcronym = buildingAcronym;
    newProject.unitDirector = unitDirector;
    if (onlyLibrary !== undefined) {
      newProject.onlyLibrary = Boolean(onlyLibrary);
    }

    return this.projectRepository.create(newProject);
  }

  public async update({ projectId, data }: IUpdateRequest): Promise<IProject> {
    const project = await this.projectRepository.findById(projectId);

    if (!project) {
      throw new Error('Projeto não encontrado.');
    }

    const updatedProject = await this.projectRepository.update(projectId, data);

    if (!updatedProject) {
      throw new Error('Falha ao atualizar o projeto.');
    }

    return updatedProject;
  }

  private modifyInspection(
    projectId: string,
    inspectionId: string,
    change: (inspection: IInspection) => IInspection
  ): Promise<IProject> {
    return this.projectRepository.modify(projectId, project => ({
      inspections: (project.inspections || []).map(i => (i.id === inspectionId ? change(i) : i)),
    }));
  }

  /** Altera a biblioteca e apaga do Storage os arquivos que deixaram de ser usados. */
  private async removeFromLibrary(projectId: string, change: (project: IProject) => Partial<IProject>): Promise<IProject> {
    const urlsOf = (project: IProject) => [
      ...(project.cadFiles || []),
      ...(project.bimFiles || []),
      ...(project.extraFiles || []),
      ...(project.photogrammetryProducts || []).flatMap(batch => batch.files || []),
    ].map(file => file.url);

    let before: string[] = [];
    const updated = await this.projectRepository.modify(projectId, project => {
      before = urlsOf(project);
      return change(project);
    });

    const inUse = new Set(urlsOf(updated));
    await Promise.all(before.filter(url => !inUse.has(url)).map(url => this.deleteLibraryFile(projectId, url)));
    return updated;
  }

  private async deleteLibraryFile(projectId: string, url: string): Promise<void> {
    // A URL foi enviada pelo navegador: só apaga o que está na biblioteca deste projeto
    const encodedPath = url?.split(`/v0/b/${this.bucket.name}/o/`)[1]?.split('?')[0];
    if (!encodedPath) return;
    try {
      const storagePath = decodeURIComponent(encodedPath);
      if (!storagePath.startsWith(`projects/${projectId}/library/`)) return;
      await this.bucket.file(storagePath).delete({ ignoreNotFound: true });
    } catch (error) {
      console.error('[ProjectService] Falha ao apagar arquivo da biblioteca no Storage:', error);
    }
  }

  private modifyBatches(
    projectId: string,
    change: (batches: IPhotogrammetryBatch[]) => IPhotogrammetryBatch[]
  ): Promise<IProject> {
    return this.projectRepository.modify(projectId, project => ({
      photogrammetryProducts: change(project.photogrammetryProducts || []),
    }));
  }

  public async createInspection({
    projectId,
    inspectionType,
    inspectionObjective,
    inspectionDate,
    inspectionResponsible,
    isPast,
    reportInfo,
  }: ICreateInspectionRequest): Promise<IInspection> {
    const newInspection: IInspection = {
      id: uuidv4(),
      inspectionType,
      inspectionObjective,
      inspectionDate,
      inspectionResponsible,
      images: [],
      isPast: isPast || false,
      reportInfo: reportInfo || {},
    };

    await this.projectRepository.modify(projectId, project => {
      const inspections = project.inspections || [];
      if (inspections.some(inspection => inspection.inspectionObjective === inspectionObjective)) {
        throw new Error(`A inspeção com objetivo "${inspectionObjective}" já existe.`);
      }
      return { inspections: [...inspections, newInspection] };
    });

    return newInspection;
  }

  public async addImagesToInspection({ projectId, inspectionId, images }: { projectId: string; inspectionId: string; images: IImage[] }): Promise<IProject> {
    // A manutenção localiza cada anomalia pelo ID
    const imagesWithIds = images.map(img => ({
      ...img,
      detections: img.detections?.map(det => ({
        ...det,
        id: det.id || uuidv4(),
        status: det.status || 'pending'
      }))
    }));

    return this.modifyInspection(projectId, inspectionId, inspection => ({
      ...inspection,
      images: [...(inspection.images || []), ...imagesWithIds],
    }));
  }

  public async addOrthoResultsToInspection({ projectId, inspectionId, orthoResults }: { projectId: string; inspectionId: string; orthoResults: IOrthoResult[] }): Promise<IProject> {
    // A manutenção localiza cada anomalia pelo ID
    const orthoWithIds = orthoResults.map(ortho => ({
      ...ortho,
      detections: ortho.detections.map(det => ({
        ...det,
        id: det.id || uuidv4(),
        status: det.status || 'pending'
      }))
    }));

    return this.modifyInspection(projectId, inspectionId, inspection => ({
      ...inspection,
      orthoResults: [...(inspection.orthoResults || []), ...orthoWithIds],
    }));
  }

  public async updateDetectionMaintenance({
    projectId,
    inspectionId,
    detectionIds,
    maintenanceAt,
    maintenanceResponsible,
    maintenanceNotes,
    maintenanceCost,
    status
  }: {
    projectId: string;
    inspectionId: string;
    detectionIds: string[];
    maintenanceAt?: string;
    maintenanceResponsible?: string;
    maintenanceNotes?: string;
    maintenanceCost?: number;
    status: 'pending' | 'resolved';
  }): Promise<IProject> {
    const applyMaintenance = <T extends { id: string }>(det: T): T =>
      detectionIds.includes(det.id)
        ? { ...det, maintenanceAt, maintenanceResponsible, maintenanceNotes, maintenanceCost, status }
        : det;

    return this.modifyInspection(projectId, inspectionId, inspection => ({
      ...inspection,
      images: inspection.images.map(img => ({ ...img, detections: img.detections?.map(applyMaintenance) })),
      orthoResults: inspection.orthoResults?.map(ortho => ({ ...ortho, detections: ortho.detections.map(applyMaintenance) })),
    }));
  }

  public async saveImageToInspection({
    projectId,
    inspectionId,
    imageData,
    detections,
  }: ISaveImageToInspectionRequest): Promise<IImage> {
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      throw new Error('Projeto não encontrado.');
    }

    const inspection = project.inspections?.find(insp => insp.id === inspectionId);
    if (!inspection) {
      throw new Error('Inspeção não encontrada.');
    }

    const base64Data = imageData.replace(/^data:image\/jpeg;base64,/, "");
    const imageBuffer = Buffer.from(base64Data, 'base64');
    const newFileName = `${uuidv4()}.jpg`;
    const hash = crypto.createHash('md5').update(imageBuffer).digest('hex');
    const size = imageBuffer.length;

    const storagePath = `projects/${projectId}/inspections/${inspectionId}/images/${newFileName}`;
    const file = this.bucket.file(storagePath);
    
    await file.save(imageBuffer, {
      metadata: { contentType: 'image/jpeg' },
      public: true
    });

    const publicUrl = `https://storage.googleapis.com/${this.bucket.name}/${storagePath}`;

    const newImage: IImage = {
      url: publicUrl,
      detections,
      originalName: newFileName,
      hash,
      size,
    };

    await this.addImagesToInspection({ projectId, inspectionId, images: [newImage] });

    return newImage;
  }

  public async saveReviewedImage({
    projectId,
    inspectionId,
    base64Data,
    detections,
    originalFileName,
    originalHash,
  }: ISaveReviewedImageRequest): Promise<IImage> {
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      throw new Error('Projeto não encontrado.');
    }
  
    const inspection = project.inspections?.find(insp => insp.id === inspectionId);
    if (!inspection) {
      throw new Error('Inspeção não encontrada.');
    }
  
    const imageBuffer = Buffer.from(base64Data, 'base64');
    const fileExtension = path.extname(originalFileName);
    const newFileName = `${uuidv4()}${fileExtension}`;
    const size = imageBuffer.length;
  
    const storagePath = `projects/${projectId}/inspections/${inspectionId}/images/${newFileName}`;
    const file = this.bucket.file(storagePath);
    
    await file.save(imageBuffer, {
      metadata: { contentType: `image/${fileExtension.replace('.', '')}` },
      public: true
    });

    const publicUrl = `https://storage.googleapis.com/${this.bucket.name}/${storagePath}`;
    
    const newImage: IImage = {
      url: publicUrl,
      detections,
      originalName: originalFileName,
      hash: originalHash,
      size,
    };
  
    await this.addImagesToInspection({ projectId, inspectionId, images: [newImage] });
  
    return newImage;
  }

  public async delete({ projectId, userRole: _userRole }: { projectId: string; userRole?: 'admin' | 'user' }): Promise<void> {
    // A permissão (só administradores) é verificada na rota
    const project = await this.projectRepository.findById(projectId);

    if (!project) {
      throw new Error('Projeto não encontrado.');
    }

    // O Storage não tem pastas: apaga tudo que começa com o caminho do projeto
    await this.bucket.deleteFiles({
      prefix: `projects/${projectId}/`
    });

    await this.projectRepository.delete(projectId);
  }

  public async updateInspection(
    projectId: string,
    inspectionId: string,
    data: {
      inspectionObjective?: string;
      inspectionType?: string;
      inspectionDate?: string;
      inspectionResponsible?: string;
      reportInfo?: IInspectionReportInfo;
    }
  ): Promise<IProject> {
    return this.modifyInspection(projectId, inspectionId, inspection => ({
      ...inspection,
      ...(data.inspectionObjective !== undefined && { inspectionObjective: data.inspectionObjective }),
      ...(data.inspectionType !== undefined && { inspectionType: data.inspectionType }),
      ...(data.inspectionDate !== undefined && { inspectionDate: data.inspectionDate }),
      ...(data.inspectionResponsible !== undefined && { inspectionResponsible: data.inspectionResponsible }),
      ...(data.reportInfo !== undefined && { reportInfo: data.reportInfo }),
    }));
  }

  public async deleteInspection(projectId: string, inspectionId: string): Promise<void> {
    await this.projectRepository.modify(projectId, project => {
      const inspections = project.inspections || [];
      if (!inspections.some(i => i.id === inspectionId)) throw new Error('Inspeção não encontrada.');
      return { inspections: inspections.filter(i => i.id !== inspectionId) };
    });

    await this.bucket.deleteFiles({
      prefix: `projects/${projectId}/inspections/${inspectionId}/`
    });
  }

  public async deleteImageFromInspection(projectId: string, inspectionId: string, imageName: string): Promise<void> {
    const decodedName = decodeURIComponent(imageName);

    await this.projectRepository.modify(projectId, project => {
      const inspections = project.inspections || [];
      if (!inspections.some(i => i.id === inspectionId)) throw new Error('Inspeção não encontrada.');

      const isTarget = (img: IImage) =>
        img.url.includes(imageName) || img.url.includes(decodedName) ||
        img.originalName === imageName || img.originalName === decodedName;

      return {
        inspections: inspections.map(i => (i.id === inspectionId ? { ...i, images: i.images.filter(img => !isTarget(img)) } : i)),
      };
    });

    const storagePath = `projects/${projectId}/inspections/${inspectionId}/images/${imageName}`;
    await this.bucket.file(storagePath).delete().catch(() => {});
  }

  public async deleteOrthoFromInspection(projectId: string, inspectionId: string, orthoName: string): Promise<void> {
    await this.projectRepository.modify(projectId, project => {
      const inspections = project.inspections || [];
      if (!inspections.find(i => i.id === inspectionId)?.orthoResults) {
        throw new Error('Inspeção ou resultados não encontrados.');
      }
      return {
        inspections: inspections.map(i =>
          i.id === inspectionId ? { ...i, orthoResults: i.orthoResults?.filter(o => !o.url.includes(orthoName)) } : i
        ),
      };
    });

    const storagePath = `projects/${projectId}/inspections/${inspectionId}/ortho/${orthoName}`;
    await this.bucket.file(storagePath).delete().catch(() => {});
    
    // A prévia tem o mesmo nome, com outro final
    const previewName = orthoName.replace('_annotated', '_preview').replace(/\..+$/, '.jpg');
    const previewPath = `projects/${projectId}/inspections/${inspectionId}/ortho/${previewName}`;
    await this.bucket.file(previewPath).delete().catch(() => {});
  }

  public async updateInspectionOrthoStatus(projectId: string, inspectionId: string, status: string | null): Promise<void> {
    await this.modifyInspection(projectId, inspectionId, inspection => ({ ...inspection, orthoStatus: status }));
  }

  // Biblioteca: arquivos CAD
  public async addCadFile(projectId: string, file: ILibraryFile): Promise<IProject> {
    return this.projectRepository.modify(projectId, project => ({ cadFiles: [...(project.cadFiles || []), file] }));
  }

  public async deleteCadFile(projectId: string, fileId: string): Promise<IProject> {
    return this.removeFromLibrary(projectId, project => ({
      cadFiles: (project.cadFiles || []).filter(f => f.id !== fileId),
    }));
  }

  // Biblioteca: modelos BIM
  public async addBimFile(projectId: string, file: ILibraryFile): Promise<IProject> {
    return this.projectRepository.modify(projectId, project => ({ bimFiles: [...(project.bimFiles || []), file] }));
  }

  public async deleteBimFile(projectId: string, fileId: string): Promise<IProject> {
    return this.removeFromLibrary(projectId, project => ({
      bimFiles: (project.bimFiles || []).filter(f => f.id !== fileId),
    }));
  }

  // Biblioteca: documentos extras
  public async addExtraFile(projectId: string, file: ILibraryFile): Promise<IProject> {
    return this.projectRepository.modify(projectId, project => ({ extraFiles: [...(project.extraFiles || []), file] }));
  }

  public async deleteExtraFile(projectId: string, fileId: string): Promise<IProject> {
    return this.removeFromLibrary(projectId, project => ({
      extraFiles: (project.extraFiles || []).filter(f => f.id !== fileId),
    }));
  }

  // Biblioteca: levantamentos fotogramétricos, em lotes por data
  public async createPhotogrammetryBatch(projectId: string, batch: IPhotogrammetryBatch): Promise<IProject> {
    return this.modifyBatches(projectId, batches => [...batches, batch]);
  }

  public async addFilesToPhotogrammetryBatch(projectId: string, batchId: string, files: ILibraryFile[]): Promise<IProject> {
    return this.modifyBatches(projectId, batches =>
      batches.map(b => (b.id === batchId ? { ...b, files: [...(b.files || []), ...files] } : b))
    );
  }

  public async deletePhotogrammetryBatch(projectId: string, batchId: string): Promise<IProject> {
    return this.removeFromLibrary(projectId, project => ({
      photogrammetryProducts: (project.photogrammetryProducts || []).filter(b => b.id !== batchId),
    }));
  }

  public async deletePhotogrammetryFile(projectId: string, batchId: string, fileId: string): Promise<IProject> {
    return this.removeFromLibrary(projectId, project => ({
      photogrammetryProducts: (project.photogrammetryProducts || []).map(b =>
        b.id === batchId ? { ...b, files: (b.files || []).filter(f => f.id !== fileId) } : b
      ),
    }));
  }

  public async updatePhotogrammetryBatch(
    projectId: string,
    batchId: string,
    data: {
      title?: string;
      date?: string;
      responsible?: string;
      description?: string;
    }
  ): Promise<IProject> {
    return this.modifyBatches(projectId, batches =>
      batches.map(b => (b.id === batchId ? {
        ...b,
        ...(data.title !== undefined && { title: data.title }),
        ...(data.date !== undefined && { date: data.date }),
        ...(data.responsible !== undefined && { responsible: data.responsible }),
        ...(data.description !== undefined && { description: data.description }),
      } : b))
    );
  }
}

export default ProjectService;
