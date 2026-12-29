// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../../config/firebase';

/** Tipos aceitos na análise de ortomosaico. */
export const ORTHO_EXTENSIONS = ['.tif', '.tiff', '.jpg', '.jpeg', '.png'];
/** Limite da máquina que faz a análise. */
export const ORTHO_MAX_BYTES = 1024 ** 3;

const extensionOf = (name: string) => name.slice(name.lastIndexOf('.')).toLowerCase();

/** Chave do texto que explica por que o arquivo não serve, ou null se estiver certo. */
export const orthoFileProblem = (file: File) => {
  if (!ORTHO_EXTENSIONS.includes(extensionOf(file.name))) return 'project_view.ortho_wrong_type';
  if (file.size > ORTHO_MAX_BYTES) return 'project_view.ortho_too_big';
  return null;
};

/** Envia o ortomosaico direto ao Storage, sem o limite de tamanho da API, e devolve o caminho dele. */
export const uploadOrtho = (
  file: File, projectId: string, inspectionId: string, signal: AbortSignal, onProgress: (percent: number) => void
) => new Promise<string>((resolve, reject) => {
  const path = `projects/${projectId}/inspections/${inspectionId}/ortho/entrada-${crypto.randomUUID()}${extensionOf(file.name)}`;
  const task = uploadBytesResumable(ref(storage, path), file);
  signal.addEventListener('abort', () => task.cancel());
  task.on(
    'state_changed',
    ({ bytesTransferred, totalBytes }) => onProgress(totalBytes ? Math.round((bytesTransferred * 100) / totalBytes) : 0),
    reject,
    () => resolve(path),
  );
});
