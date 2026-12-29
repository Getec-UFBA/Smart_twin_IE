# Hospedagem e publicação

Onde cada parte roda na nuvem, como configurar, publicar e resolver problemas.

## Índice

1. [Arquitetura e endereços](#1-arquitetura-e-endereços)
2. [Máquinas e custos](#2-máquinas-e-custos)
3. [Variáveis de ambiente](#3-variáveis-de-ambiente)
4. [Publicar atualizações](#4-publicar-atualizações)
5. [Criar um ambiente do zero](#5-criar-um-ambiente-do-zero)
6. [Problemas comuns](#6-problemas-comuns)

---

## 1. Arquitetura e endereços

```text
Navegador
  |
  +--> Firebase Auth (login)
  +--> Cloud Storage (envio de capas e arquivos)
  +--> Firebase Hosting (site)
          |
          +--> /api/** --> Cloud Functions "api" (backend, São Paulo)
                              |
                              +--> Firestore e Cloud Storage
                              +--> Cloud Run "ai-service" (IA, us-central1)
```

| Parte | Onde roda | Endereço |
| :--- | :--- | :--- |
| Site | Firebase Hosting | <https://smart-twins-ie.web.app> e <https://smart-twins-ie.firebaseapp.com> |
| Backend | Cloud Functions V2, `southamerica-east1` | `https://smart-twins-ie.web.app/api` |
| IA | Cloud Run, `us-central1` | `https://ai-service-924973446777.us-central1.run.app` |

- **Projeto no Firebase e no Google Cloud:** `smart-twins-ie`
- **Bucket do Storage:** `smart-twins-ie.firebasestorage.app`
- **Plano:** Blaze. O backend, a IA e o Storage não funcionam no plano gratuito.

### Consoles

| Console | Para quê |
| :--- | :--- |
| [Firebase](https://console.firebase.google.com/project/smart-twins-ie/overview) | Visão geral |
| [Authentication](https://console.firebase.google.com/project/smart-twins-ie/authentication/users) | Contas e redefinição de senha |
| [Firestore](https://console.firebase.google.com/project/smart-twins-ie/firestore) | Dados |
| [Storage](https://console.firebase.google.com/project/smart-twins-ie/storage) | Fotos e arquivos |
| [Hosting](https://console.firebase.google.com/project/smart-twins-ie/hosting) | Domínios e versões publicadas |
| [Google Cloud](https://console.cloud.google.com/welcome?project=smart-twins-ie) | Faturamento e cotas |
| [Cloud Run](https://console.cloud.google.com/run/detail/us-central1/ai-service?project=smart-twins-ie) | Uso e versões da IA |
| [Cloud Logging](https://console.cloud.google.com/logs/query?project=smart-twins-ie) | Registros do backend e da IA |
| [Cloud Build](https://console.cloud.google.com/cloud-build/builds?region=us-central1&project=smart-twins-ie) | Compilações da IA |
| [Secret Manager](https://console.cloud.google.com/security/secret-manager?project=smart-twins-ie) | Segredos |

---

## 2. Máquinas e custos

Os valores padrão do Google não servem: a IA e o laudo em PDF precisam de mais memória.

| | IA (Cloud Run) | Ortomosaicos (Cloud Run Job `ortho-job`) | Backend (Cloud Functions) |
| :--- | :--- | :--- | :--- |
| **Memória** | 8 GiB; mínimo de 4 GiB | 8 GiB | 2 GiB |
| **CPU** | 4; mínimo de 2 | 4 | 1 |
| **Tempo limite** | 900 s | 2 h, com uma repetição | 540 s |
| **Pedidos por máquina** | 1 | uma análise | padrão |
| **Onde mudar** | `deploy_ai.sh` | `deploy_ai.sh` | `backend/src/server.ts` |

- **Tarefa separada:** o serviço da IA só tem processador enquanto responde a um pedido. O ortomosaico leva vários minutos, então roda em uma tarefa, que tem a máquina inteira até o fim.
- **Memória da tarefa:** o arquivo e a cópia marcada ficam na memória. Por isso o limite é de 1 GB por ortomosaico.
- **Um pedido por máquina:** com o limite em 1, duas análises de fotos não disputam a mesma memória.
- **Memória do backend:** se a IA estiver fora do ar, é o backend que gera o laudo, e o Chrome precisa desse espaço.

### Custo

O Cloud Run cobra pelo tempo em que está processando. Sem uso, vai a zero máquinas, sem custo de processamento.

| Modo | Máquina | Script |
| :--- | :--- | :--- |
| Alto desempenho | 8 GiB e 4 CPUs | `./scale_up_ai.sh` |
| Econômico | 2 GiB e 1 CPU | `./scale_down_ai.sh` |

Os dois modos valem para as fotos e o laudo; o ortomosaico usa a própria tarefa, sempre com 8 GiB. Cada `./deploy_ai.sh` também devolve a máquina para 8 GiB e 4 CPUs.

---

## 3. Variáveis de ambiente

São dois arquivos, criados a partir dos modelos `.env.example`. A IA não precisa de `.env`.

### Site (`frontend/.env`)

Ficam visíveis no navegador; não são segredos. Todas vêm de **Configurações do projeto > Geral > Seus aplicativos**, no Firebase.

| Variável | Descrição |
| :--- | :--- |
| `VITE_FIREBASE_API_KEY` | Chave pública do app |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<projeto>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ID do projeto |
| `VITE_FIREBASE_STORAGE_BUCKET` | `<projeto>.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Identificador de envio |
| `VITE_FIREBASE_APP_ID` | Identificador do app |
| `VITE_FIREBASE_MEASUREMENT_ID` | Opcional: Google Analytics |

### Backend (`backend/.env`)

**Confidenciais: nunca vão para o Git.**

| Variável | Descrição |
| :--- | :--- |
| `FIREBASE_PROJECT_ID` | ID do projeto |
| `FIREBASE_CLIENT_EMAIL` | E-mail da conta de serviço |
| `FIREBASE_PRIVATE_KEY` | Campo `private_key` do JSON da conta de serviço, com os `\n` |
| `FIREBASE_STORAGE_BUCKET` | Bucket do Storage |
| `PYTHON_SERVICE_URL` | Endereço da IA |
| `AI_SERVICE_TOKEN` | Chave entre o backend e a IA. Obrigatória no deploy: `openssl rand -hex 32` |
| `JWT_SECRET` | Não é mais usada pelo código, mas o deploy ainda exige o segredo. Qualquer texto aleatório |
| `PORT` | Porta local; o padrão é `3001` |
| `ALLOWED_ORIGINS` | Opcional: outros domínios que podem chamar a API, separados por vírgula |

O JSON da conta de serviço sai em **Configurações do projeto > Contas de serviço > Gerar nova chave privada**.

### Segredos em produção

O backend publicado não lê o `.env`. O `deploy_fix.sh` copia os valores para o Secret Manager: `PROJECT_ID_FB`, `CLIENT_EMAIL_FB`, `PRIVATE_KEY_FB`, `STORAGE_BUCKET_FB`, `JWT_SECRET_FB`, `PYTHON_SERVICE_URL` e `AI_SERVICE_TOKEN`.

A IA lê o mesmo `AI_SERVICE_TOKEN` e recusa chamadas sem ele. Ao trocar essa chave, publique o backend e a IA em seguida: entre um e outro, a análise pode falhar.

---

## 4. Publicar atualizações

Entre antes com uma conta que administre o projeto:

```bash
firebase login        # sem navegador: firebase login --no-localhost
firebase use default  # deve responder smart-twins-ie
gcloud auth login
```

| O que mudou | Comando |
| :--- | :--- |
| Tudo | `./deploy_ai.sh` e depois `./deploy_fix.sh` |
| IA, modelos ou conversão do PDF | `./deploy_ai.sh` |
| Site, backend, regras ou variáveis | `./deploy_fix.sh` |
| Só o site | `cd frontend && npm run build && cd .. && firebase deploy --only hosting` |
| Só o backend | `cd backend && npm run build && cd .. && firebase deploy --only functions` |
| Só as regras | `firebase deploy --only firestore,storage` |

---

## 5. Criar um ambiente do zero

Para recriar a plataforma em outra conta ou montar um ambiente de testes. Troque `ID-DO-PROJETO` pelo ID novo.

### 5.1. Firebase

1. Crie o projeto no [Firebase Console](https://console.firebase.google.com/) e ative o plano **Blaze**.
2. **Authentication:** ative o provedor **E-mail/senha** e crie o primeiro usuário.
3. **Firestore:** crie o banco na edição **Standard**, em **modo de produção**, na região `southamerica-east1`.
4. **Storage:** ative em **modo de produção**, na mesma região.
5. Troque o ID do projeto em `.firebaserc`, em `deploy_ai.sh` e em `scale_up_ai.sh` e `scale_down_ai.sh`.
6. Preencha `backend/.env` e `frontend/.env` ([seção 3](#3-variáveis-de-ambiente)).
7. Publique as regras do repositório:
   ```bash
   firebase deploy --only firestore,storage --project ID-DO-PROJETO
   ```

> **Nunca** use `allow read, write: if request.auth != null`. O cadastro é aberto: qualquer pessoa com conta leria e alteraria o banco inteiro.

### 5.2. Primeiro administrador

É criado à mão; os seguintes são promovidos na página **Usuários**. No Firestore, crie dois documentos:

| Coleção | ID do documento | Campos |
| :--- | :--- | :--- |
| `users` | UID do usuário no Authentication | `id` (o UID), `email`, `name`, `company`, `role`: `"admin"`, `createdAt` (data) |
| `authorized_emails` | E-mail em minúsculas | `status`: `"registered"`, `role`: `"admin"`, `uid` |

### 5.3. Serviço de IA

1. Ative os serviços do Google Cloud:
   ```bash
   gcloud config set project ID-DO-PROJETO
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
   ```
2. Crie o segredo com o mesmo valor de `AI_SERVICE_TOKEN` do `backend/.env` e deixe o Cloud Run lê-lo:
   ```bash
   firebase functions:secrets:set AI_SERVICE_TOKEN --project ID-DO-PROJETO
   gcloud secrets add-iam-policy-binding AI_SERVICE_TOKEN \
     --member="serviceAccount:NUMERO-DO-PROJETO-compute@developer.gserviceaccount.com" \
     --role="roles/secretmanager.secretAccessor"
   ```
3. Baixe os modelos (`git lfs pull`) e publique com `./deploy_ai.sh`. Ele envia a pasta `ai-service/`, compila a imagem na nuvem e cria o serviço e a tarefa de ortomosaicos. A tarefa roda com uma conta sem permissões, e a conta do backend recebe autorização só para iniciá-la.
4. Copie o endereço mostrado no fim para `PYTHON_SERVICE_URL`, em `backend/.env`.

O serviço aceita chamadas sem login do Google para o backend alcançá-lo; quem protege o acesso é o `AI_SERVICE_TOKEN`. Para limitar gastos, defina no console no máximo 3 instâncias.

A IA roda em contêiner porque a imagem, com PyTorch, YOLO, OpenCV e GDAL, passa do tamanho aceito pelo Cloud Functions e precisa de bibliotecas do sistema. A receita está em [`ai-service/Dockerfile`](../ai-service/Dockerfile).

### 5.4. Site e backend

```bash
./deploy_fix.sh
```

---

## 6. Problemas comuns

| Sintoma | Causa provável | O que fazer |
| :--- | :--- | :--- |
| `Missing or insufficient permissions` | O navegador tentou acessar o Firestore direto, e as regras bloqueiam de propósito | Fazer o acesso pela API. **Não** liberar as regras |
| A pessoa entra, mas não vê os botões de excluir ou a troca de papéis | O papel dela é `user` | Um administrador muda o papel em **Usuários**. Sem nenhum administrador, siga a [seção 5.2](#52-primeiro-administrador) |
| Erro 404 ao enviar fotos ou criar projeto | O Storage não foi ativado | Ativar o Storage no Firebase |
| "Não foi possível iniciar a análise" do ortomosaico | A tarefa `ortho-job` não existe ou o backend não tem autorização | Rodar `./deploy_ai.sh` |
| "A análise parou no meio" | A tarefa caiu, em geral por falta de memória | Ver os registros de `ortho-job` no Cloud Run; se for memória, aumentar em `deploy_ai.sh` |
| Todas as análises falham com erro 401 | O `AI_SERVICE_TOKEN` do backend e o da IA são diferentes | Publicar os dois em seguida: `./deploy_fix.sh` e `./deploy_ai.sh` |
| Erro ao gerar o laudo em PDF | Falta de memória no backend, quando a IA está fora do ar | Conferir a IA e manter `memory: '2GiB'` em `server.ts` |
| O deploy diz que faltam segredos | Eles não estão no Secret Manager | Rodar `./deploy_fix.sh` |
| A IA não inicia, com erro ao carregar o modelo | Os arquivos `.pt` não foram baixados | Rodar `git lfs pull` e publicar de novo |
