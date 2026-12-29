// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import axios from 'axios';
import path from 'path';
import { randomUUID } from 'crypto';
import { getApp } from 'firebase-admin/app';
import { storage } from '../config/firebase';
import { aiServiceHeaders } from '../config/serviceAuth';
import { IGeoDetection, IOrthoJob, IProject } from '../models/IProject';
import ProjectRepository from '../repositories/ProjectRepository';

const JOB_REGION = 'us-central1';
const JOB_NAME = 'ortho-job';

// A tarefa guarda o arquivo e a cópia marcada na memória da máquina (8 GiB)
const MAX_BYTES = 1024 ** 3;
// Validade dos links entregues à tarefa: maior que o tempo limite dela (2 h, com uma repetição)
const LINK_TTL_MS = 6 * 60 * 60 * 1000;
// A tarefa informa a etapa a cada 10 partes; sem notícia por este tempo, ela caiu
const SILENCE_LIMIT_MS = 20 * 60 * 1000;

const CONTENT_TYPES: Record<string, string> = {
  '.tif': 'image/tiff', '.tiff': 'image/tiff', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
};

interface IJobStatus {
  state: 'running' | 'done' | 'error';
  message: string;
  progress: number;
}

/** Recusa que pode ser mostrada ao usuário. */
export class OrthoRequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** Código numérico de erro do Google (Storage ou Firestore). */
const errorCode = (error: unknown) => (error as { code?: unknown })?.code;

/**
 * Análise de ortomosaicos em uma tarefa separada.
 *
 * A tarefa só conhece links temporários do Storage, onde lê o arquivo e grava o andamento e o resultado.
 * Quem leva o resultado para a inspeção é `sync`, sempre que o projeto é aberto.
 */
class OrthoService {
  private projectRepository = new ProjectRepository();

  private get bucket() {
    return storage.bucket();
  }

  /** Pasta de trabalho, fora de `projects/`: as regras do Storage não deixam o navegador chegar nela. */
  private workFile(jobId: string, name: string) {
    return this.bucket.file(`ortho-jobs/${jobId}/${name}`);
  }

  public async start(project: IProject, inspectionId: string, storagePath: string, originalName: string): Promise<IProject> {
    const folder = `projects/${project.id}/inspections/${inspectionId}/ortho/`;
    const name = storagePath.startsWith(folder) ? storagePath.slice(folder.length) : '';
    const extension = path.extname(name).toLowerCase();
    if (!/^entrada-[0-9a-f-]{36}\.[a-z]+$/i.test(name) || !CONTENT_TYPES[extension]) {
      throw new OrthoRequestError(400, 'Envie o ortomosaico em TIFF, JPG ou PNG.');
    }

    const source = this.bucket.file(storagePath);
    const [exists] = await source.exists();
    if (!exists) throw new OrthoRequestError(400, 'O arquivo não chegou ao Storage. Envie de novo.');
    const [metadata] = await source.getMetadata();
    if (Number(metadata.size) > MAX_BYTES) {
      await source.delete({ ignoreNotFound: true });
      throw new OrthoRequestError(413, 'O ortomosaico passa de 1 GB. Reduza a resolução ou divida a área.');
    }

    // Uma análise que já terminou ou caiu não pode impedir a próxima
    const synced = await this.sync(project);
    const running = synced.inspections?.find(i => i.id === inspectionId)?.orthoJob;
    if (running) {
      if (running.source !== storagePath) await source.delete({ ignoreNotFound: true });
      throw new OrthoRequestError(409, 'Já existe um ortomosaico em análise nesta inspeção.');
    }

    const job: IOrthoJob = { id: randomUUID(), originalName, source: storagePath, startedAt: new Date().toISOString() };
    const updated = await this.projectRepository.modify(project.id, current => ({
      inspections: (current.inspections || []).map(inspection => {
        if (inspection.id !== inspectionId) return inspection;
        if (inspection.orthoJob) throw new OrthoRequestError(409, 'Já existe um ortomosaico em análise nesta inspeção.');
        return { ...inspection, orthoJob: job, orthoError: null };
      }),
    }));

    try {
      const status: IJobStatus = { state: 'running', message: 'Preparando a análise...', progress: 0 };
      await this.workFile(job.id, 'status.json').save(JSON.stringify(status), { contentType: 'application/json', resumable: false });
      await this.launch(await this.createTask(project.id, inspectionId, job));
    } catch (error) {
      // O erro do Axios traz os links assinados: registra só o motivo
      console.error('[OrthoService] Falha ao iniciar a tarefa:', axios.isAxiosError(error)
        ? `${error.response?.status ?? error.code} ${JSON.stringify(error.response?.data?.error?.message ?? '')}`
        : error);
      await this.finish(project.id, inspectionId, job, { orthoError: null });
      throw new OrthoRequestError(502, 'Não foi possível iniciar a análise. Tente de novo em alguns minutos.');
    }
    return this.sync(updated);
  }

  /** Atualiza as análises em andamento: mostra a etapa atual ou grava na inspeção o que terminou. */
  public async sync(project: IProject): Promise<IProject> {
    let result = project;
    for (const inspection of project.inspections || []) {
      const job = inspection.orthoJob;
      if (!job) continue;
      try {
        const current = await this.readStatus(job);
        if (current.state === 'done') {
          result = await this.saveResult(project.id, inspection.id, job);
        } else if (current.state === 'error') {
          result = await this.finish(project.id, inspection.id, job, { orthoError: current.message });
        } else {
          const live = { ...job, status: current.message, progress: current.progress };
          result = {
            ...result,
            inspections: (result.inspections || []).map(i => (i.id === inspection.id && i.orthoJob?.id === job.id ? { ...i, orthoJob: live } : i)),
          };
        }
      } catch (error) {
        // Não impede abrir o projeto: a próxima consulta tenta de novo
        console.error(`[OrthoService] Falha ao consultar a análise ${job.id}:`, error);
      }
    }
    return result;
  }

  private async readStatus(job: IOrthoJob): Promise<IJobStatus> {
    const file = this.workFile(job.id, 'status.json');
    let lastNews = Date.parse(job.startedAt);
    let status: IJobStatus = { state: 'running', message: 'Preparando a análise...', progress: 0 };
    try {
      const [[metadata], [content]] = await Promise.all([file.getMetadata(), file.download()]);
      lastNews = Date.parse(String(metadata.updated));
      status = JSON.parse(content.toString());
    } catch (error) {
      if (errorCode(error) !== 404) throw error;
    }
    if (status.state === 'running' && Date.now() - lastNews > SILENCE_LIMIT_MS) {
      return { state: 'error', message: 'A análise parou no meio. Envie o arquivo de novo.', progress: 0 };
    }
    return status;
  }

  private outputPath(projectId: string, inspectionId: string, job: IOrthoJob, kind: 'annotated' | 'preview') {
    const extension = kind === 'preview' ? '.jpg' : path.extname(job.source).toLowerCase();
    return `projects/${projectId}/inspections/${inspectionId}/ortho/${job.id}_${kind}${extension}`;
  }

  private async saveResult(projectId: string, inspectionId: string, job: IOrthoJob): Promise<IProject> {
    const [content] = await this.workFile(job.id, 'result.json').download();
    const { detections } = JSON.parse(content.toString()) as { detections: IGeoDetection[] };
    const [annotated, preview] = (['annotated', 'preview'] as const).map(kind => this.outputPath(projectId, inspectionId, job, kind));
    await Promise.all([annotated, preview].map(name => this.bucket.file(name).makePublic()));

    const urlOf = (name: string) => `https://storage.googleapis.com/${this.bucket.name}/${name}`;
    const orthoResult = {
      url: urlOf(annotated),
      previewUrl: urlOf(preview),
      originalName: job.originalName,
      // A manutenção localiza cada anomalia pelo ID
      detections: detections.map(detection => ({ ...detection, id: randomUUID(), status: 'pending' as const })),
    };

    try {
      return await this.finish(projectId, inspectionId, job, { orthoError: null }, orthoResult);
    } catch (error) {
      // INVALID_ARGUMENT: o projeto passou de 1 MB, o limite do Firestore. Repetir não resolve
      if (errorCode(error) !== 3) throw error;
      return this.finish(projectId, inspectionId, job, {
        orthoError: `Foram encontradas ${detections.length} anomalias, mais do que cabe neste projeto. Crie outro projeto para este ortomosaico.`,
      });
    }
  }

  /** Encerra a análise uma única vez, mesmo com duas páginas abertas, e apaga os arquivos de trabalho. */
  private async finish(
    projectId: string,
    inspectionId: string,
    job: IOrthoJob,
    changes: { orthoError: string | null },
    orthoResult?: { url: string; previewUrl: string; originalName: string; detections: IGeoDetection[] }
  ): Promise<IProject> {
    const project = await this.projectRepository.modify(projectId, current => ({
      inspections: (current.inspections || []).map(inspection => {
        if (inspection.id !== inspectionId || inspection.orthoJob?.id !== job.id) return inspection;
        const orthoResults = orthoResult ? [...(inspection.orthoResults || []), orthoResult] : inspection.orthoResults;
        return { ...inspection, ...changes, orthoResults, orthoJob: null };
      }),
    }));
    await Promise.all([
      this.bucket.deleteFiles({ prefix: `ortho-jobs/${job.id}/` }),
      this.bucket.file(job.source).delete({ ignoreNotFound: true }),
    ]).catch(error => console.error('[OrthoService] Sobraram arquivos de trabalho:', error));
    return project;
  }

  /** Links temporários: a tarefa lê e grava só estes arquivos, sem nenhuma outra permissão. */
  private async createTask(projectId: string, inspectionId: string, job: IOrthoJob) {
    const expires = Date.now() + LINK_TTL_MS;
    const extension = path.extname(job.source).toLowerCase();
    const contentType = CONTENT_TYPES[extension];
    const readUrl = async (name: string) =>
      (await this.bucket.file(name).getSignedUrl({ version: 'v4', action: 'read', expires }))[0];
    const writeUrl = async (name: string, type: string) =>
      (await this.bucket.file(name).getSignedUrl({ version: 'v4', action: 'write', expires, contentType: type }))[0];

    const [source, annotated, preview, status, result] = await Promise.all([
      readUrl(job.source),
      writeUrl(this.outputPath(projectId, inspectionId, job, 'annotated'), contentType),
      writeUrl(this.outputPath(projectId, inspectionId, job, 'preview'), 'image/jpeg'),
      writeUrl(`ortho-jobs/${job.id}/status.json`, 'application/json'),
      writeUrl(`ortho-jobs/${job.id}/result.json`, 'application/json'),
    ]);
    return { extension, contentType, source, annotated, preview, status, result };
  }

  /** Com a IA na nuvem, inicia o Cloud Run Job; com a IA local, pede a ela que abra a tarefa. */
  private async launch(task: Record<string, string>): Promise<void> {
    const serviceUrl = process.env.PYTHON_SERVICE_URL || 'http://localhost:8001';
    if (!new URL(serviceUrl).hostname.endsWith('.run.app')) {
      await axios.post(`${serviceUrl}/process-ortho/`, task, { headers: aiServiceHeaders(), timeout: 30000 });
      return;
    }

    const googleProject = process.env.PROJECT_ID_FB || process.env.FIREBASE_PROJECT_ID || process.env.FB_PROJECT_ID;
    const accessToken = await getApp().options.credential!.getAccessToken();
    await axios.post(
      `https://run.googleapis.com/v2/projects/${googleProject}/locations/${JOB_REGION}/jobs/${JOB_NAME}:run`,
      { overrides: { containerOverrides: [{ env: [{ name: 'ORTHO_TASK', value: JSON.stringify(task) }] }] } },
      { headers: { Authorization: `Bearer ${accessToken.access_token}` }, timeout: 30000 }
    );
  }
}

export default OrthoService;
