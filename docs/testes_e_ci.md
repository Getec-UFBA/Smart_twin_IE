# Testes e integração contínua

## Índice

1. [Rodar tudo](#1-rodar-tudo)
2. [Rodar por parte](#2-rodar-por-parte)
3. [O que é testado](#3-o-que-é-testado)
4. [GitHub Actions](#4-github-actions)

---

## 1. Rodar tudo

Na raiz do projeto:

| Comando | O que faz |
| :--- | :--- |
| `./run_tests.sh` | Testes do backend, do site e da IA, e validação de deploy |
| `./run_tests.sh --lint` | Padrão do código: ESLint (backend e site) e Ruff (IA) |
| `./run_tests.sh --backend` | Só o backend |
| `./run_tests.sh --frontend` | Só o site |
| `./run_tests.sh --ai` | Só a IA |
| `./run_tests.sh --deploy` | Scripts, configuração do Firebase e compilação |
| `./run_tests.sh --docker` | Compilação da imagem da IA |
| `npm run test:emulators` | Regras do Firebase e edições simultâneas, no emulador |

O teste no emulador não usa credenciais nem dados reais. Precisa de Java 21, `firebase-tools` e `npm install` na raiz e no backend.

---

## 2. Rodar por parte

```bash
# Backend
cd backend
npm run lint
npm test              # tipos e testes
npm run test:unit     # só os testes

# Site
cd frontend
npm run lint
npm test
npm run build

# IA
cd ai-service
pip install -r requirements.txt -r requirements-dev.txt
ruff check . && ruff format --check .
pytest -v
```

---

## 3. O que é testado

### Backend (Vitest)

| Arquivo em `backend/src/` | O que cobre |
| :--- | :--- |
| `middlewares/__tests__/auth.spec.ts` | Token, papéis e de onde vem o papel de cada pessoa |
| `routes/__tests__/access-control.spec.ts` | Quem pode chamar cada rota |
| `controllers/__tests__/duplicates.spec.ts` | Fotos repetidas |
| `services/__tests__/` | Sessão, projetos, comunicação com a IA e laudo |
| `__tests__/deploy-config.spec.ts` | Regras e configuração de publicação |
| `repositories/__tests__/concurrency.emulator.ts` | Duas pessoas editando o mesmo projeto (emulador) |

### Site (Vitest e Testing Library)

| Pasta em `frontend/src/` | O que cobre |
| :--- | :--- |
| `services/` | Token enviado nas chamadas à API |
| `components/` | `Layout`, `MainNav`, `PasswordInput`, `ProtectedRoute` e `EditLibraryProjectModal` |
| `pages/` | `Home`, `Projetos`, `ProjectView`, `Biblioteca`, `BibliotecaView`, `AdminDashboard`, `Profile`, `Login`, `ForgotPassword`, `ChangePassword` e `RegisterUser` |

### IA (Pytest)

| Arquivo em `ai-service/tests/` | O que cobre |
| :--- | :--- |
| `test_ortho_processor.py` | Remoção de marcações repetidas e desenho nas imagens |
| `test_api_endpoints.py` | Rotas e troca de modelo |
| `test_service_auth.py` | Chave entre o backend e a IA |

Os testes da IA não carregam o modelo. Eles não medem a qualidade da detecção.

### Regras do Firebase

`tests/firebase-rules.test.mjs` confere, no emulador, o que o navegador pode ler e gravar no Firestore e no Storage.

---

## 4. GitHub Actions

Arquivo: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Roda em cada envio para `master`, `main`, `develop`, `feat/**` e `fix/**`, e em pull requests para as três primeiras.

| Etapa | O que faz |
| :--- | :--- |
| `backend-ci` | ESLint, tipos, testes e compilação |
| `frontend-ci` | ESLint, testes e compilação |
| `ai-service-ci` | Ruff e testes |
| `firebase-emulator-ci` | Regras do Firebase e edições simultâneas |
| `deploy-and-docker-ci` | Validação de deploy e imagem da IA, depois das outras quatro |
