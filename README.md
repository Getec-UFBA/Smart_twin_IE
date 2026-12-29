# Smart Twin IE Platform (Smart Inspects)

Plataforma web do GETEC/UFBA para inspeção de edificações com drone. O site recebe fotos e ortomosaicos, encontra anomalias em coberturas com inteligência artificial, acompanha os reparos e gera o laudo em PDF.

A plataforma tem duas áreas:

* **Projetos com IA:** inspeções analisadas pelo modelo de detecção, com anomalias, manutenção e laudo.
* **Biblioteca:** arquivos de cada edificação, sem passar pela IA: inspeções por data, CAD, BIM, levantamentos fotogramétricos e documentos extras.

---

## Arquitetura do Sistema

1. **`frontend/` (React + Vite):** o site. (Porta `5173`)
2. **`backend/` (Node.js + Express + TypeScript):** API, permissões, laudos e acesso ao Firebase. (Porta `3001`)
3. **`ai-service/` (Python + FastAPI + YOLO11x):** detecção de anomalias e conversão do laudo em PDF. (Porta `8001`)

---

## Configuração das Variáveis de Ambiente (`.env`)

A aplicação necessita de **dois arquivos `.env` separados** (um dentro da pasta `backend/` e outro dentro da pasta `frontend/`). O serviço `ai-service/` não necessita de arquivo `.env`.

### Onde criar os arquivos `.env`:

```text
Smart_twin_IE/
│
├── backend/
│   ├── .env                    <-- [CRIAR AQUI] Variáveis da API e credenciais do Firebase Admin
│   └── ...
│
├── frontend/
│   ├── .env                    <-- [CRIAR AQUI] Credenciais públicas do Firebase Web App
│   └── ...
│
└── ai-service/                 (não requer arquivo .env)
```

### 1. Backend (`backend/.env`)
Crie o arquivo em `backend/.env` com as seguintes chaves:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_STORAGE_BUCKET`
- `JWT_SECRET` (não é mais usada pelo código, mas o deploy ainda exige)
- `PYTHON_SERVICE_URL`
- `AI_SERVICE_TOKEN` (chave entre backend e IA; obrigatória no deploy, opcional localmente. Gere com `openssl rand -hex 32`)
- `PORT`

### 2. Frontend (`frontend/.env`)
Crie o arquivo em `frontend/.env` com as seguintes chaves:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

---

## Estrutura de Diretórios

```text
Smart_twin_IE/
├── .devcontainer/        # Configuração do ambiente isolado de desenvolvimento (Docker)
│   ├── Dockerfile        # Imagem base com Python 3.11, Node 22, GDAL, OpenCV e Puppeteer
│   ├── devcontainer.json # Mapeamento de portas e extensões do VS Code
│   └── post-create.sh    # Instalação automática de dependências no container
├── frontend/             # Aplicação Web em React + Vite + TypeScript (Porta 5173)
│   ├── .env              # [OBRIGATÓRIO] Variáveis do Firebase Web (Vite)
│   ├── src/              # Componentes, páginas, serviços e contexto
│   └── vite.config.ts    # Configurações do Vite e servidor local
├── backend/              # API REST em Node.js + Express + TypeScript (Porta 3001)
│   ├── .env              # [OBRIGATÓRIO] Credenciais do Firebase Admin e chave da IA
│   ├── src/              # Rotas, controladores, serviços Firebase e PDF
│   └── public/           # Arquivos estáticos
├── ai-service/           # Microserviço de Inteligência Artificial em Python (Porta 8001)
│   ├── main.py           # API FastAPI e rotas de inferência
│   ├── ortho_processor.py# Processamento geoespacial de ortofotos (GDAL/Rasterio)
│   ├── models/           # Modelos de detecção YOLO (.pt)
│   └── requirements.txt  # Dependências Python
├── docs/                 # Documentação técnica
├── run_tests.sh          # Testes e verificação do padrão do código
├── start.sh              # Script de inicialização unificada para Linux/macOS/DevContainer
├── start.bat             # Script de inicialização unificada para Windows
├── deploy_ai.sh          # Publicação da IA no Cloud Run
└── deploy_fix.sh         # Publicação no Firebase (site, backend e regras)
```

---

## Como Executar o Projeto

### Antes de começar: baixar o código e os modelos

Os modelos da IA ficam no **Git LFS**. Instale-o antes ([git-lfs.com](https://git-lfs.com); no macOS, `brew install git-lfs`) e baixe o projeto:

```bash
git lfs install
git clone git@github.com:Getec-UFBA/Smart_twin_IE.git
cd Smart_twin_IE
git lfs pull
ls -lh ai-service/models
```

Cada arquivo `.pt` deve ter cerca de 110 MB. Se tiver menos de 1 KB, é só a referência do Git LFS e a IA não inicia: rode `git lfs pull` de novo.

Depois, crie os dois arquivos `.env` descritos acima.

### Opção A: Utilizando DevContainer (Recomendado)

O projeto possui um ambiente pré-configurado via **Dev Containers (VS Code + Docker)** que instala automaticamente todas as dependências do sistema operacional (GDAL, C++, OpenCV, Puppeteer) e pacotes Node.js e Python.

1. Instale o **Docker** e a extensão **Dev Containers** no VS Code.
2. Abra a pasta do projeto no VS Code.
3. Pressione `F1` e escolha **Dev Containers: Reopen in Container**.
4. Aguarde a construção do container e a execução automática do script de pós-criação.
5. No terminal integrado do VS Code, execute:
   ```bash
   ./start.sh
   ```
6. Acesse os serviços localmente:
   - **Frontend (React)**: [http://localhost:5173](http://localhost:5173)
   - **Backend API**: [http://localhost:3001](http://localhost:3001)
   - **AI Service**: [http://localhost:8001](http://localhost:8001)

**No macOS e no Windows**, esta é a opção indicada: tudo roda em Linux dentro do contêiner.

- Reserve cerca de 8 GB de memória para o Docker (no Docker Desktop, **Settings > Resources**).
- Se as dependências já foram instaladas fora do contêiner, apague `backend/node_modules`, `frontend/node_modules` e `ai-service/venv` antes de abri-lo. Elas são próprias de cada sistema, e o contêiner não as refaz se já existirem.
- No macOS, a IA roda só no processador e pode ser mais lenta do que em um Linux nativo.

---

### Opção B: Instalação Manual (Sem Docker)

#### Pré-requisitos
- **Node.js**: v20 ou v22 LTS
- **Python**: v3.10 ou v3.11
- **GDAL e ferramentas C++**: Necessários no SO para compilação geoespacial.

#### 1. Instalar Dependências

No Linux / macOS:
```bash
bash .devcontainer/post-create.sh
```

No macOS, instale antes os programas e crie o ambiente da IA com o Python 3.11:
```bash
brew install python@3.11 node@22
brew link --overwrite --force node@22
python3.11 -m venv ai-service/venv
./ai-service/venv/bin/pip install -r ai-service/requirements.txt
```

> **Limitação no macOS sem Docker:** a geração do laudo em PDF pode falhar, porque o Chrome é aberto com uma opção feita para Linux (`--single-process`). Para gerar laudos, use o DevContainer.

No Windows (CMD / PowerShell):
```cmd
cd frontend && npm install && cd ..
cd backend && npm install && cd ..
cd ai-service && python -m venv venv && .\venv\Scripts\activate && pip install -r requirements.txt && cd ..
```

#### 2. Iniciar Todos os Serviços

No Linux / macOS / DevContainer:
```bash
./start.sh
```

No Windows:
```cmd
start.bat
```

---

## Testes Automatizados e CI/CD

O repositório conta com uma suíte de testes unitários para todas as camadas e uma esteira de Integração Contínua (CI) configurada via **GitHub Actions** (`.github/workflows/ci.yml`).

Para executar a suíte completa de testes localmente de forma simples:

```bash
chmod +x run_tests.sh
./run_tests.sh
```

Opções disponíveis no script:
* `./run_tests.sh --lint` — Verifica o padrão do código (ESLint e Ruff).
* `./run_tests.sh --backend` — Executa apenas os testes unitários da API Node.js (Vitest).
* `./run_tests.sh --frontend` — Executa apenas os testes unitários da aplicação React (Vitest + Testing Library).
* `./run_tests.sh --ai` — Executa os testes do serviço de visão computacional (Pytest).
* `./run_tests.sh --deploy` — Valida sintaxe de scripts bash, integridade do `firebase.json` e regras de segurança (`firestore.rules` e `storage.rules`).
* `npm install && npm run test:emulators` — Testa as regras do Firebase e as edições simultâneas no emulador (requer Java 21 e `firebase-tools`).
* `./run_tests.sh --docker` — Valida a compilação da imagem Docker do `ai-service`.

Para detalhes completos da cobertura e arquitetura da esteira de CI, consulte o manual [`docs/testes_e_ci.md`](docs/testes_e_ci.md).

---

## Sequência de Deploy para Produção

1. **IA e laudos (Cloud Run):**
   ```bash
   ./deploy_ai.sh
   ```
2. **Site, backend e regras (Firebase):**
   ```bash
   ./deploy_fix.sh
   ```

Os pré-requisitos e a primeira publicação estão em [`docs/hospedagem.md`](docs/hospedagem.md).

---

## Documentação

| Documento | Conteúdo |
| :--- | :--- |
| [`docs/modulos.md`](docs/modulos.md) | O que cada parte do código faz e onde mexer |
| [`docs/fluxo_inspecao.md`](docs/fluxo_inspecao.md) | Da criação da inspeção ao laudo |
| [`docs/api.md`](docs/api.md) | Rotas do backend e da IA |
| [`docs/banco_de_dados.md`](docs/banco_de_dados.md) | Coleções, campos e regras de acesso |
| [`docs/hospedagem.md`](docs/hospedagem.md) | Nuvem, variáveis de ambiente, publicação e problemas comuns |
| [`docs/testes_e_ci.md`](docs/testes_e_ci.md) | Testes e verificação automática |
| [`docs/convencoes.md`](docs/convencoes.md) | Padrão de código, comentários, commits e documentação |
| [`LICENSE`](LICENSE) | Direitos e condições de uso |
| [`SECURITY.md`](SECURITY.md) | Como relatar uma falha de segurança |

---

## Endereços de Produção (Hospedagem)

| Componente | Endereço / URL | Plataforma | Observações |
| :--- | :--- | :--- | :--- |
| **Aplicação Web (Principal)** | [https://smart-twins-ie.web.app](https://smart-twins-ie.web.app) | Firebase Hosting | Domínio padrão de produção |
| **Aplicação Web (Alternativa)** | [https://smart-twins-ie.firebaseapp.com](https://smart-twins-ie.firebaseapp.com) | Firebase Hosting | Domínio secundário do Firebase |
| **Backend API (REST)** | `https://smart-twins-ie.web.app/api` | Firebase Cloud Functions V2 | Roteado via rewrite no Firebase Hosting (`southamerica-east1`) |
| **Serviço de IA** | `https://ai-service-924973446777.us-central1.run.app` | Google Cloud Run | Microsserviço de inferência YOLO e ortofotos |

* **ID do Projeto Firebase / Google Cloud:** `smart-twins-ie`

### Consoles de Gerenciamento Web

* **Google Cloud Console:** [console.cloud.google.com](https://console.cloud.google.com/welcome?project=smart-twins-ie)
* **Google Cloud Run (ai-service):** [console.cloud.google.com/run](https://console.cloud.google.com/run/detail/us-central1/ai-service?project=smart-twins-ie)
* **Cloud Logging (Logs em tempo real):** [console.cloud.google.com/logs](https://console.cloud.google.com/logs/query?project=smart-twins-ie)
* **Cloud Build (Deploys Docker):** [console.cloud.google.com/cloud-build](https://console.cloud.google.com/cloud-build/builds?region=us-central1&project=smart-twins-ie)
* **Firebase Console:** [console.firebase.google.com](https://console.firebase.google.com/project/smart-twins-ie/overview)
* **Cloud Firestore:** [console.firebase.google.com/firestore](https://console.firebase.google.com/project/smart-twins-ie/firestore)
* **Cloud Storage:** [console.firebase.google.com/storage](https://console.firebase.google.com/project/smart-twins-ie/storage)

---

## Resumo das Portas e Serviços

| Serviço | Diretório | Tecnologia | Porta |
| :--- | :--- | :--- | :--- |
| **Frontend Web** | `frontend/` | React 19 + Vite | `5173` |
| **Backend API** | `backend/` | Node.js + Express + Firebase Admin | `3001` |
| **AI Service** | `ai-service/` | Python + FastAPI + YOLO11x + GDAL | `8001` |
