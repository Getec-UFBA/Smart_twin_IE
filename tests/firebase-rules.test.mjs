// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

// Testa firestore.rules e storage.rules no emulador. Rode com: npm run test:emulators
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, listAll, deleteObject, getDownloadURL } from 'firebase/storage';

const bytes = new Uint8Array([1, 2, 3]);
const png = { contentType: 'image/png' };
let env, db, files, anonymousFiles;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-smart-twin',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 18080 },
    storage: { rules: fs.readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 19199 },
  });
  await env.withSecurityRulesDisabled(async admin => {
    await setDoc(doc(admin.firestore(), 'users/ana'), { role: 'user' });
    await setDoc(doc(admin.firestore(), 'users/bia'), { role: 'user' });
    await setDoc(doc(admin.firestore(), 'projects/p'), { name: 'Prédio' });
    await uploadBytes(ref(admin.storage(), 'projects/p/planta.dwg'), bytes);
  });
  const ana = env.authenticatedContext('ana');
  db = ana.firestore();
  files = ana.storage();
  anonymousFiles = env.unauthenticatedContext().storage();
});

after(() => env.cleanup());

test('usuário lê só o próprio perfil e não muda o próprio papel', async () => {
  await assertSucceeds(getDoc(doc(db, 'users/ana')));
  await assertFails(getDoc(doc(db, 'users/bia')));
  await assertFails(updateDoc(doc(db, 'users/ana'), { role: 'admin' }));
  await assertFails(setDoc(doc(db, 'authorized_emails/ana'), { role: 'admin' }));
});

test('projetos só são acessados pela API', async () => {
  await assertFails(getDocs(collection(db, 'projects')));
  await assertFails(updateDoc(doc(db, 'projects/p'), { name: 'x' }));
  await assertFails(deleteDoc(doc(db, 'projects/p')));
});

test('visitante não lê, lista nem envia arquivos', async () => {
  await assertFails(getBytes(ref(anonymousFiles, 'projects/p/planta.dwg')));
  await assertFails(listAll(ref(anonymousFiles, 'projects')));
  await assertFails(uploadBytes(ref(anonymousFiles, 'projects/p/novo'), bytes));
});

test('usuário lê e envia arquivos novos', async () => {
  await assertSucceeds(getBytes(ref(files, 'projects/p/planta.dwg')));
  const uploaded = ref(files, 'projects/p/library/cad/nova.dwg');
  await assertSucceeds(uploadBytes(uploaded, bytes));
  await assertSucceeds(getDownloadURL(uploaded));
  await assertSucceeds(uploadBytes(ref(files, 'library/covers/capa.png'), bytes, png));
});

test('usuário não lista, sobrescreve nem apaga', async () => {
  const existing = ref(files, 'projects/p/planta.dwg');
  await assertFails(listAll(ref(files, 'projects')));
  await assertFails(uploadBytes(existing, bytes));
  await assertFails(deleteObject(existing));
});

test('avatar: só imagem e só na própria pasta', async () => {
  const own = ref(files, 'avatars/ana/foto.png');
  await assertSucceeds(uploadBytes(own, bytes, png));
  await assertSucceeds(uploadBytes(own, bytes, png));
  await assertFails(uploadBytes(ref(files, 'avatars/bia/foto.png'), bytes, png));
  await assertFails(uploadBytes(ref(files, 'avatars/ana/pagina.html'), bytes, { contentType: 'text/html' }));
});
