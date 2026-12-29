# Módulos do sistema

O que cada parte do repositório faz e onde mexer em cada caso.

## Índice

1. [Visão geral](#1-visão-geral)
2. [Ambiente de desenvolvimento](#2-ambiente-de-desenvolvimento)
3. [Serviço de IA (`ai-service/`)](#3-serviço-de-ia-ai-service)
4. [Backend (`backend/`)](#4-backend-backend)
5. [Site (`frontend/`)](#5-site-frontend)
6. [Scripts e configuração na raiz](#6-scripts-e-configuração-na-raiz)
7. [Onde mexer](#7-onde-mexer)

---

## 1. Visão geral

```text
Navegador
  |
  +--> Firebase Auth (login e senha)
  +--> Cloud Storage (envio de capas, fotos da Biblioteca e documentos)
  +--> Firebase Hosting (site)
          |
          +--> /api/** --> Cloud Functions (backend)
                              |
                              +--> Firestore (dados)
                              +--> Cloud Storage (imagens analisadas)
                              +--> Cloud Run (IA e conversão do laudo em PDF)
```

---

## 2. Ambiente de desenvolvimento

Pasta [`.devcontainer/`](../.devcontainer): contêiner para o VS Code com Python 3.11, Node 22, GDAL e as bibliotecas do Chrome.

- `Dockerfile`: a imagem.
- `devcontainer.json`: portas (`5173`, `3001` e `8001`) e extensões.
- `post-create.sh`: instala as dependências das três partes, se ainda não existirem.

O passo a passo e os cuidados no macOS estão no [`README.md`](../README.md#como-executar-o-projeto).

---

## 3. Serviço de IA (`ai-service/`)

Python, FastAPI, Ultralytics (YOLO11x), Rasterio, Shapely, OpenCV e Playwright.

| Arquivo | O que faz |
| :--- | :--- |
| [`main.py`](../ai-service/main.py) | Rotas: análise de fotos, laudo em PDF e troca de modelo. |
| [`ortho_job.py`](../ai-service/ortho_job.py) | Tarefa que analisa um ortomosaico do início ao fim. |
| [`model_paths.py`](../ai-service/model_paths.py) | Caminhos dos modelos. |
| [`ortho_processor.py`](../ai-service/ortho_processor.py) | Análise do ortomosaico em partes, coordenadas geográficas e imagens marcadas. |
| [`service_auth.py`](../ai-service/service_auth.py) | Exige a chave `X-Service-Token` em todas as rotas. |
| [`export_model.py`](../ai-service/export_model.py) | Converte o modelo para ONNX, mais rápido em CPU. Uso manual. |
| [`models/`](../ai-service/models) | Modelos treinados: `best (3).pt` (em uso) e `last (2).pt`. Se existir `best.onnx`, ele é usado no lugar do primeiro. |
| [`Dockerfile`](../ai-service/Dockerfile) | Imagem publicada no Cloud Run. |
| [`requirements.txt`](../ai-service/requirements.txt) | Dependências, com versões fixas. Para atualizar, troque o número e confira se as detecções continuam iguais. As de teste e lint ficam em `requirements-dev.txt`. |

---

## 4. Backend (`backend/`)

Node.js 22, Express, TypeScript e Firebase Admin. O caminho de uma requisição é rota → controlador → serviço → repositório.

### Entrada e configuração

| Arquivo | O que faz |
| :--- | :--- |
| [`src/server.ts`](../backend/src/server.ts) | Inicia o Express: porta 3001 localmente, função `api` no Firebase. |
| [`src/config/firebase.ts`](../backend/src/config/firebase.ts) | Conecta ao Firebase com o `.env` ou com os segredos da nuvem. |
| [`src/config/serviceAuth.ts`](../backend/src/config/serviceAuth.ts) | Chave usada com a IA e assinatura temporária dos retornos dela. |
| [`src/config/upload.ts`](../backend/src/config/upload.ts) | Pastas temporárias dos envios. |

### Rotas (`src/routes/`)

`index.ts` reúne `auth`, `user`, `profile` e `project`. `asyncRouter.ts` garante que um erro em função assíncrona vire resposta, sem derrubar o servidor. A lista completa está em [`api.md`](api.md).

### Intermediários (`src/middlewares/`)

- `auth.ts`: confere o token (`authenticateToken`), o papel (`authorizeRole`) e a assinatura da IA (`authenticateAiCallback`).
- `rateLimit.ts`: limite de envios para a IA e de laudos, por usuário.

### Controladores (`src/controllers/`)

`AuthController`, `UserController`, `ProfileController` e `ProjectController`: leem a requisição, chamam os serviços e montam a resposta.

### Serviços (`src/services/`)

| Arquivo | O que faz |
| :--- | :--- |
| `ProjectService.ts` | Projetos, inspeções, manutenção e Biblioteca, incluindo os arquivos no Storage. |
| `ReportService.ts` | Monta o laudo e o converte em PDF. |
| `ImageProcessingService.ts` | Conversa com o serviço de IA. |
| `UserService.ts` | Cadastro e papéis, iguais no Firestore e no Firebase Auth. |
| `AuthService.ts` | Confere o token e devolve o perfil. |
| `UpdateProfileService.ts` e `UpdateAvatarService.ts` | Dados e foto do perfil. |

### Dados

- `src/repositories/`: leitura e gravação das coleções `projects` e `users`. As edições de projeto usam transação, para duas pessoas não apagarem a mudança uma da outra.
- `src/models/`: tipos dos dados, detalhados em [`banco_de_dados.md`](banco_de_dados.md).
- `src/utils/errors.ts`: leitura de mensagens e códigos de erro.
- `src/scripts/check-firestore.ts`: verificação manual da conexão com o Firestore.

---

## 5. Site (`frontend/`)

React 19, TypeScript, Vite, React Bootstrap, i18next e Firebase.

### Base

| Arquivo | O que faz |
| :--- | :--- |
| [`src/App.tsx`](../frontend/src/App.tsx) | Endereços do site. |
| [`src/theme.css`](../frontend/src/theme.css) | Cores e estilos comuns, nos temas claro e escuro. |
| [`src/i18n.ts`](../frontend/src/i18n.ts) e `src/locales/` | Textos em português e inglês. |
| [`src/services/api.ts`](../frontend/src/services/api.ts) | Chamadas ao backend, já com o token. |
| [`src/config/firebase.ts`](../frontend/src/config/firebase.ts) | Conexão com o Firebase. |
| [`src/services/errors.ts`](../frontend/src/services/errors.ts) | Leitura de erros da API e do Firebase. |
| `src/contexts/` | Usuário logado (`AuthContext`) e tema (`ThemeContext`). Cada um tem um `Provider`, que guarda o estado. |

### Páginas (`src/pages/`)

| Pasta | Endereço | O que mostra |
| :--- | :--- | :--- |
| `Home` | `/` | Apresentação para visitantes. Para quem entrou, o início (`UserHome.tsx`), com o resumo dos projetos. |
| `Login`, `RegisterUser`, `ForgotPassword` | `/login`, `/register-user`, `/forgot-password` | Entrada, cadastro aberto e recuperação de senha por e-mail. |
| `Projetos` | `/projetos` | Projetos com IA. |
| `ProjectView` | `/projetos/:id` | Visão geral, inspeções, envio para a IA, manutenção e laudo. |
| `Biblioteca` | `/biblioteca` | Edificações com arquivos guardados. |
| `BibliotecaView` | `/biblioteca/:id` | Inspeções, CAD, BIM, fotogrametria e documentos extras. |
| `AdminDashboard` | `/usuarios` | Usuários. Administradores mudam papéis aqui. |
| `Profile`, `ChangePassword` | `/profile`, `/change-password` | Dados, foto e senha de quem está logado. |

Dentro de `ProjectView`: `ProjectOverview.tsx` é a visão geral, `ProcessingStatus.tsx` é a espera da análise e `anomalies.ts` faz a contagem de anomalias.

### Componentes (`src/components/`)

| Componente | O que faz |
| :--- | :--- |
| `Layout`, `MainNav`, `SiteFooter` | Cabeçalho, menu e rodapé. Os itens do menu ficam em `MainNav/items.ts`. |
| `AuthShell` | Moldura das telas de entrada, cadastro e senha. |
| `ProtectedRoute` | Manda para o login quem não entrou. |
| `MaintenanceFeedback` | Janela de manutenção das anomalias. |
| `InspectionReportFields` | Campos da inspeção que aparecem no laudo. |
| `EditLibraryProjectModal` | Edição de uma edificação da Biblioteca. |
| `BuildingPhoto`, `AnomalyTag`, `ResolvedRing` | Foto da edificação, etiqueta de anomalia e anel de resolvidas. |
| `PasswordInput`, `LanguageSwitcher`, `ThemeToggleSwitch` | Campo de senha, idioma e tema. |

---

## 6. Scripts e configuração na raiz

| Arquivo | O que faz |
| :--- | :--- |
| `start.sh` e `start.bat` | Iniciam as três partes localmente. |
| `run_tests.sh` | Testes e verificação do padrão do código. |
| `scripts/test-deploy.sh` | Confere scripts, configuração e compilação antes de publicar. |
| `deploy_ai.sh` | Publica a IA e a tarefa de ortomosaicos no Cloud Run. |
| `deploy_fix.sh` | Envia os segredos e publica o site, o backend e as regras do Firebase. |
| `scale_up_ai.sh` e `scale_down_ai.sh` | Aumentam e reduzem a máquina da IA. |
| `firebase.json` | Configuração do Firebase. |
| `firestore.rules` e `storage.rules` | O que o navegador pode acessar diretamente. |

---

## 7. Onde mexer

| Para | Vá em |
| :--- | :--- |
| Trocar o modelo da IA | `ai-service/models/` e os caminhos no início de `ai-service/main.py` |
| Mudar o laudo | `generateHtmlReport`, em `backend/src/services/ReportService.ts` |
| Mudar nomes ou cores das anomalias no laudo | `getClassInfo`, no mesmo arquivo |
| Criar uma tela | `frontend/src/pages/` e `frontend/src/App.tsx` |
| Mudar o menu | `frontend/src/components/MainNav/items.ts` |
| Mudar textos do site | `frontend/src/locales/`, nos dois idiomas |
| Criar uma rota na API | `backend/src/routes/` e `backend/src/controllers/` |
| Mudar permissões | `backend/src/routes/` (quem acessa cada rota) e `backend/src/middlewares/auth.ts` |
| Mudar variáveis de ambiente | `.env` de cada parte e [`hospedagem.md`](hospedagem.md) |
| Publicar | `./deploy_ai.sh` e `./deploy_fix.sh`, conforme [`hospedagem.md`](hospedagem.md) |
