# Smart Twin IE Platform (Smart Inspects)

Plataforma web para visualização, análise e gerenciamento de inspeções técnicas, acervo documental e gêmeos digitais de engenharia civil e infraestrutura. O sistema integra um **frontend React (Vite)**, um **backend Node.js (Express/Firebase)** e um **serviço de Inteligência Artificial (FastAPI/YOLO)** em Python para detecção de anomalias e análise geoespacial de ortofotos.

A plataforma divide-se em dois eixos operacionais principais:
* **Projetos:** Gestão de gêmeos digitais 3D (BIM/IFC), mapas interativos de voos de drone, inferência com inteligência artificial para detecção de patologias, revisão técnica e planos de ação.
* **Biblioteca:** Repositório técnico e documental organizado por edificação em 4 pilares (Inspeções separadas por data, Projetos CAD, Modelos BIM e Levantamentos Fotogramétricos), com suporte a inspeções históricas e sincronização segura com os projetos.

---

## Arquitetura do Sistema

O projeto é dividido em três serviços principais dispostos no repositório:

1. **`frontend/` (React + Vite)**: Interface do usuário para navegação em mapas interativos, exibição de gêmeos digitais, acervo documental na Biblioteca, relatórios e gestão de usuários. (Porta `5173`)
2. **`backend/` (Node.js + Express + TypeScript)**: API central, autenticação com cadastro aberto, gerenciamento de relatórios (Puppeteer PDF), integração com o Firebase Firestore e Storage. (Porta `3001`)
3. **`ai-service/` (Python + FastAPI + YOLO)**: Microserviço de visão computacional e análise geoespacial para identificação de componentes, defeitos e processamento de ortofotos GeoTIFF. (Porta `8001`)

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
- `JWT_SECRET`
- `PYTHON_SERVICE_URL`
- `AI_SERVICE_TOKEN` (chave entre backend e IA; obrigatoria no deploy, opcional localmente. Gere com `openssl rand -hex 32`)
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
│   ├── .env              # [OBRIGATÓRIO] Chaves secretas, Firebase Admin e JWT
│   ├── src/              # Rotas, controladores, serviços Firebase e PDF
│   └── public/           # Arquivos estáticos e modelos de relatório
├── ai-service/           # Microserviço de Inteligência Artificial em Python (Porta 8001)
│   ├── main.py           # API FastAPI e rotas de inferência
│   ├── ortho_processor.py# Processamento geoespacial de ortofotos (GDAL/Rasterio)
│   ├── models/           # Modelos de detecção YOLO (.pt)
│   └── requirements.txt  # Dependências Python
├── start.sh              # Script de inicialização unificada para Linux/macOS/DevContainer
├── start.bat             # Script de inicialização unificada para Windows
└── deploy_fix.sh         # Script automatizado de deploy no Firebase (Functions + Hosting)
```

---

## Como Executar o Projeto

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
* `./run_tests.sh --backend` — Executa apenas os testes unitários da API Node.js (Vitest).
* `./run_tests.sh --frontend` — Executa apenas os testes unitários da aplicação React (Vitest + Testing Library).
* `./run_tests.sh --ai` — Executa os testes do serviço de visão computacional (Pytest).
* `./run_tests.sh --deploy` — Valida sintaxe de scripts bash, integridade do `firebase.json` e regras de segurança (`firestore.rules` e `storage.rules`).
* `npm install && npm run test:emulators` — Testa as regras do Firebase e as edições simultâneas no emulador (requer Java 21 e `firebase-tools`).
* `./run_tests.sh --docker` — Valida a compilação da imagem Docker do `ai-service`.

Para detalhes completos da cobertura e arquitetura da esteira de CI, consulte o manual [`docs/testes_e_ci.md`](docs/testes_e_ci.md).

---

## Sequencia de Deploy para Producao

Ao atualizar a plataforma ou subir novas melhorias:

### 1. Primeiro: Deploy do Servico de IA e Relatorios (Cloud Run)
Publica o microservico de Inteligencia Artificial e o motor Chromium de geracao de relatorios PDF:

```bash
chmod +x deploy_ai.sh
./deploy_ai.sh
```

### 2. Segundo: Deploy da Aplicacao e Backend (Firebase)
Compila o frontend React, envia os segredos atualizados e publica a API (Cloud Functions) que chama o servico de IA:

```bash
chmod +x deploy_fix.sh
./deploy_fix.sh
```

---

## Manuais e Documentacoes Tecnicas (`docs/`)

A pasta [`docs/`](docs/) reune guias detalhados para administradores, desenvolvedores e pesquisadores:

1. **[`docs/modulos.md`](docs/modulos.md):** Mapa arquitetural detalhado de cada modulo do sistema (`.devcontainer`, `ai-service`, `backend`, `frontend`, scripts e matriz de consulta rapida).
2. **[`docs/hospedagem.md`](docs/hospedagem.md):** Manual de infraestrutura, provisionamento do zero, deploy no Firebase/Cloud Run, escalonamento dinamico de hardware e resolucao de problemas.
3. **[`docs/api.md`](docs/api.md):** Contrato completo de todos os endpoints REST (Backend e IA), parametros de requisicao, cabecalhos de autenticacao e respostas JSON.
4. **[`docs/fluxo_inspecao.md`](docs/fluxo_inspecao.md):** Ciclo de vida ponta a ponta da inspecao (upload do drone, fatiamento matricial com IA, georreferenciamento GDAL, revisao humana e relatorio PDF).
5. **[`docs/banco_de_dados.md`](docs/banco_de_dados.md):** Dicionario de dados e modelagem NoSQL do Cloud Firestore (`projects`, `users`, `authorized_emails`), regras de seguranca e estrategia de backup.
6. **[`docs/testes_e_ci.md`](docs/testes_e_ci.md):** Guia de testes unitários, validações pré-deploy, integridade Docker e fluxo de CI no GitHub Actions.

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
| **AI Service** | `ai-service/` | Python + FastAPI + YOLOv8 + GDAL | `8001` |
