// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import path from 'path';
import fs from 'fs';
import os from 'os';

// No Firebase Functions, só a pasta temporária do sistema aceita gravação
const isProduction = process.env.NODE_ENV === 'production' || !!process.env.FUNCTION_NAME;

const rootTmp = isProduction ? os.tmpdir() : path.resolve(__dirname, '..', '..', 'tmp');

const tmpFolder = path.join(rootTmp, 'uploads');
const reviewsTempFolder = path.join(rootTmp, 'reviews');
const projectsUploadFolder = path.resolve(__dirname, '../../public/uploads/projects');

if (!fs.existsSync(tmpFolder)) {
  fs.mkdirSync(tmpFolder, { recursive: true });
}
if (!fs.existsSync(reviewsTempFolder)) {
  fs.mkdirSync(reviewsTempFolder, { recursive: true });
}

export default {
  tempDirectory: tmpFolder,
  reviewsDirectory: reviewsTempFolder,
  projectsDirectory: projectsUploadFolder,
};
