# Smart Twin IE

Plataforma web do GETEC/UFBA para inspeção de edificações com drone. O site recebe fotos e ortomosaicos, encontra anomalias em coberturas com inteligência artificial, acompanha os reparos e gera o laudo em PDF.

A plataforma tem duas áreas:

* **Projetos com IA:** inspeções analisadas pelo modelo de detecção, com anomalias, manutenção e laudo.
* **Biblioteca:** arquivos de cada edificação, sem passar pela IA: inspeções por data, CAD, BIM, levantamentos fotogramétricos e documentos extras.

![Página inicial, com as anomalias pendentes e as duas áreas do site](docs/guia/imagens/inicio.jpg)

**Em produção:** [smart-twins-ie.web.app](https://smart-twins-ie.web.app)

| Parte | Pasta | Tecnologia | Porta local |
| :--- | :--- | :--- | :--- |
| Site | `frontend/` | React 19 + Vite | `5173` |
| Backend: API, permissões e laudos | `backend/` | Node.js + Express + TypeScript | `3001` |
| IA: detecção de anomalias e PDF | `ai-service/` | Python + FastAPI + YOLO11x | `8001` |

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

### Configurar os arquivos `.env`

São dois: um do backend e um do site. A IA não precisa.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Preencha os dois com os dados do Firebase. Cada arquivo diz onde encontrar cada valor, e a lista completa está em [`docs/hospedagem.md`](docs/hospedagem.md#3-variáveis-de-ambiente). O `backend/.env` é confidencial: nunca o envie ao Git.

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
6. Abra o site em [http://localhost:5173](http://localhost:5173).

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

## Documentação

| Documento | Conteúdo |
| :--- | :--- |
| [Guia do usuário (PDF)](docs/guia_do_usuario.pdf) | Como usar o site, com telas: inspeção, fotos, manutenção e laudo |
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

## Estrutura de Diretórios

```text
Smart_twin_IE/
├── .devcontainer/        # Configuração do ambiente isolado de desenvolvimento (Docker)
│   ├── Dockerfile        # Imagem base com Python 3.11, Node 22, GDAL, OpenCV e Puppeteer
│   ├── devcontainer.json # Mapeamento de portas e extensões do VS Code
│   └── post-create.sh    # Instalação automática de dependências no container
├── frontend/             # Aplicação Web em React + Vite + TypeScript (Porta 5173)
│   ├── .env.example      # Modelo do .env: variáveis do Firebase Web
│   ├── src/              # Componentes, páginas, serviços e contexto
│   └── vite.config.ts    # Configurações do Vite e servidor local
├── backend/              # API REST em Node.js + Express + TypeScript (Porta 3001)
│   ├── .env.example      # Modelo do .env: credenciais do Firebase Admin e chave da IA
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
