import { onRequest } from 'firebase-functions/v2/https';
import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import routes from './routes';
import path from 'path';

const app = express();

app.disable('x-powered-by');

// Em produção o site e a API têm a mesma origem; outros domínios entram em ALLOWED_ORIGINS (separados por vírgula).
const allowedOrigins = [
  'https://smart-twins-ie.web.app',
  'https://smart-twins-ie.firebaseapp.com',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean),
  ...(process.env.K_SERVICE ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
];
app.use(cors({ origin: allowedOrigins }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

// LOG DE REQUISIÇÕES
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - Type: ${req.headers['content-type']}`);
  next();
});

// IMPORTANTE: Em Firebase Functions, NÃO use parsers globais se for lidar com arquivos pesados.
// Vamos deixar para cada rota decidir como ler o corpo.
app.use((req, res, next) => {
  if (req.headers['content-type']?.includes('multipart/form-data')) {
    // Pula parsers para uploads
    return next();
  }
  express.json({ limit: '100mb' })(req, res, next);
});

app.use((req, res, next) => {
  if (req.headers['content-type']?.includes('multipart/form-data')) {
    // Pula parsers para uploads
    return next();
  }
  express.urlencoded({ extended: true, limit: '100mb' })(req, res, next);
});

app.use('/api', routes);

app.use((req, res) => {
  res.status(404).json({ error: `Rota ${req.method} ${req.path} não encontrada.` });
});

// Último recurso: registra o erro e responde sem expor detalhes internos
const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error?.status >= 400 && error?.status < 500 ? error.status : 500;
  if (status === 500) console.error('[API] Erro não tratado:', error);
  res.status(status).json({ error: status === 500 ? 'Erro interno do servidor.' : 'Requisição inválida.' });
};
app.use(handleError);

// --- CONFIGURAÇÃO DE DEPLOY (FIREBASE FUNCTIONS V2) ---
export const api = onRequest({
  timeoutSeconds: 540,
  memory: '2GiB',
  region: 'southamerica-east1',
  secrets: ['PROJECT_ID_FB', 'CLIENT_EMAIL_FB', 'PRIVATE_KEY_FB', 'STORAGE_BUCKET_FB', 'JWT_SECRET_FB', 'PYTHON_SERVICE_URL', 'AI_SERVICE_TOKEN']
}, app);

// --- MODO DE DESENVOLVIMENTO LOCAL ---
// Se estivermos em produção ou no ambiente do Firebase, não rodamos o listen()
const isFirebase = !!(process.env.K_SERVICE || process.env.FUNCTION_NAME || process.env.FIREBASE_CONFIG || process.env.FUNCTIONS_EMULATOR);

if (!isFirebase) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`🚀 Standalone Server started on port ${PORT}!`);
  });
}
