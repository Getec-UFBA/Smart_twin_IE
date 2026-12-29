// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import * as dotenv from 'dotenv';
import path from 'path';

// O .env fica em lugares diferentes ao rodar do código-fonte e da pasta compilada
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

if (!getApps().length) {
  // A chave privada chega com aspas ou com \n literal, conforme a origem (.env ou Secret Manager)
  const formatPrivateKey = (key?: string) => {
    if (!key) return undefined;
    
    // Se o .env inteiro foi salvo como segredo, separa só a linha da chave
    if (key.includes('FIREBASE_PRIVATE_KEY=')) {
      const match = key.match(/FIREBASE_PRIVATE_KEY="?([^"\n]+)"?/);
      if (match) key = match[1];
    }

    return key
      .replace(/^"(.*)"$/, '$1')
      .replace(/^'(.*)'$/, '$1')
      .replace(/\\n/g, '\n');
  };

  // Em produção valem os segredos com final _FB; localmente, as variáveis do .env
  const privateKey = formatPrivateKey(process.env.PRIVATE_KEY_FB || process.env.FIREBASE_PRIVATE_KEY || process.env.FB_PRIVATE_KEY);
  const projectId = process.env.PROJECT_ID_FB || process.env.FIREBASE_PROJECT_ID || process.env.FB_PROJECT_ID;
  const clientEmail = process.env.CLIENT_EMAIL_FB || process.env.FIREBASE_CLIENT_EMAIL || process.env.FB_CLIENT_EMAIL;

  if (projectId && clientEmail && privateKey) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      storageBucket: process.env.STORAGE_BUCKET_FB || process.env.FIREBASE_STORAGE_BUCKET || process.env.FB_STORAGE_BUCKET,
    });
  } else {
    console.warn('Firebase Admin not initialized: missing credentials. (Expected during build/analysis if .env is missing)');
  }
}

const db = getApps().length ? getFirestore() : null!;
if (db) db.settings({ ignoreUndefinedProperties: true });

const auth = getApps().length ? getAuth() : null!;
const storage = getApps().length ? getStorage() : null!;

export { db, auth, storage };
