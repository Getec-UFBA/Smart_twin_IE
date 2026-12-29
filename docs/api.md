# API REST

Rotas do backend (Node.js) e do serviço de IA (FastAPI). As rotas do backend estão em [`backend/src/routes/`](../backend/src/routes) e as da IA em [`ai-service/main.py`](../ai-service/main.py).

## Índice

1. [Regras gerais](#1-regras-gerais)
2. [Sessão (`/auth`)](#2-sessão-auth)
3. [Usuários (`/users`)](#3-usuários-users)
4. [Perfil (`/profile`)](#4-perfil-profile)
5. [Projetos (`/projects`)](#5-projetos-projects)
6. [Inspeções](#6-inspeções)
7. [Análise por IA](#7-análise-por-ia)
8. [Biblioteca](#8-biblioteca)
9. [Serviço de IA](#9-serviço-de-ia)

---

## 1. Regras gerais

### Endereços

| Ambiente | Backend | Serviço de IA |
| :--- | :--- | :--- |
| Local | `http://localhost:3001/api` | `http://localhost:8001` |
| Produção | `https://smart-twins-ie.web.app/api` | `https://ai-service-924973446777.us-central1.run.app` |

### Autenticação

Quase todas as rotas exigem o token do Firebase Auth:

```http
Authorization: Bearer <ID_TOKEN_DO_FIREBASE>
```

| Acesso | Quem pode |
| :--- | :--- |
| **Público** | Qualquer um, sem token |
| **Membro** | Qualquer usuário autenticado (`user` ou `admin`) |
| **Admin** | Só `admin`; os demais recebem `403` |

Membros criam e editam. **Todas as rotas `DELETE` são exclusivas de administradores.**

### Limites

Por usuário e por minuto: 60 envios para a IA (`process-images` e `process-ortho`) e 10 laudos em PDF. Acima disso, a resposta é `429`.

### Erros

O corpo traz a descrição em `error` ou, nas rotas de `/users` e nas falhas de autenticação, em `message`.

```json
{ "error": "Projeto não encontrado." }
```

---

## 2. Sessão (`/auth`)

O login, a troca e a recuperação de senha são feitos no navegador, direto com o Firebase Auth. O backend só valida o token.

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `POST /auth/login` | Público | Recebe `{ "token": "..." }` e devolve `{ token, user }`. `401` se o token for inválido. |

`GET /debug-fb` (público) mostra se o Firebase Admin foi iniciado. Serve só para diagnóstico.

---

## 3. Usuários (`/users`)

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `POST /users` | Membro | Conclui o próprio cadastro, depois de criar a conta no Firebase Auth. |
| `GET /users` | Membro | Lista todos os usuários. |
| `GET /users/:id` | Membro | Perfil de um usuário. |
| `PATCH /users/:id/role` | Admin | Promove ou rebaixa: `{ "role": "admin" }` ou `{ "role": "user" }`. Vale na hora. Ninguém altera o próprio papel (`400`). |
| `POST /users/authorize` | Admin | Reserva um papel para um e-mail: `{ "email": "...", "role": "admin" }`. Se a conta já existe, muda o papel na hora. |
| `GET /users/authorized` | Admin | Lista os e-mails com papel reservado. |

### Cadastro

```json
{ "name": "Nome Completo", "company": "Nome da Instituição" }
```

O cadastro é aberto, e toda conta nova é `user`. O `id` e o e-mail vêm do token; `id`, `email` e `role` enviados no corpo são ignorados. Um papel reservado em `authorized_emails` só vale se o e-mail da conta estiver verificado.

### Exemplo de usuário

```json
{
  "id": "uid-de-exemplo",
  "name": "Maria Exemplo",
  "email": "maria@exemplo.com",
  "role": "user",
  "company": "GETEC UFBA",
  "avatarUrl": "https://firebasestorage.googleapis.com/.../avatar.jpg"
}
```

---

## 4. Perfil (`/profile`)

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `GET /profile/me` | Membro | Dados de quem está logado. |
| `PUT /profile/me` | Membro | Atualiza `name`, `company` e `bio`. |
| `PATCH /profile/avatar` | Membro | Troca a foto: `{ "avatarUrl": "https://..." }`. O navegador envia o arquivo ao Cloud Storage antes; aqui chega só o link. |

---

## 5. Projetos (`/projects`)

Um projeto é uma edificação. O mesmo registro aparece em **Projetos com IA** e na **Biblioteca**; com `onlyLibrary: true`, só na Biblioteca.

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `GET /projects` | Membro | Lista todos os projetos. |
| `POST /projects` | Membro | Cria um projeto. |
| `GET /projects/:id` | Membro | Projeto completo, com inspeções, anomalias e arquivos da Biblioteca. |
| `PUT /projects/:id` | Membro | Altera só os dados cadastrais. Inspeções, arquivos e `userId` enviados no corpo são ignorados. |
| `DELETE /projects/:id` | Admin | Exclui o projeto e os arquivos dele no Storage. |

### Criar projeto

```json
{
  "name": "Pavilhão de Aulas",
  "address": "Campus Ondina, Salvador, BA",
  "type": "Edificação educacional",
  "responsible": "Eng. Responsável",
  "buildingYear": "2015",
  "builtArea": "3200",
  "facadeTypology": "Pintura acrílica sobre argamassa",
  "roofTypology": "Telha metálica termoacústica",
  "buildingAcronym": "PAF",
  "unitDirector": "Direção da unidade",
  "coverImageUrl": "https://firebasestorage.googleapis.com/.../capa.jpg",
  "onlyLibrary": false,
  "modules": { "progress": true, "security": true, "maintenance": true }
}
```

A capa e o modelo BIM (`bimModelUrl`) são opcionais e também são enviados ao Storage pelo navegador.

---

## 6. Inspeções

Todas as rotas começam com `/projects/:projectId/inspections`.

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `POST /` | Membro | Cria uma inspeção. |
| `PUT /:inspectionId` | Membro | Altera objetivo, tipo, data, responsável e dados do laudo. |
| `DELETE /:inspectionId` | Admin | Exclui a inspeção e os arquivos dela. |
| `POST /:inspectionId/images` | Membro | Guarda fotos **sem** passar pela IA (Biblioteca). |
| `POST /:inspectionId/save-image` | Membro | Guarda uma imagem em base64 (`imageData`) com as detecções informadas. Nenhuma tela usa hoje. |
| `PATCH /:inspectionId/detections` | Membro | Registra a manutenção de uma ou mais anomalias. |
| `DELETE /:inspectionId/images/:imageName` | Admin | Exclui uma foto. |
| `DELETE /:inspectionId/ortho/:orthoName` | Admin | Exclui um ortomosaico. |

### Criar inspeção

```json
{
  "inspectionType": "Cobertura",
  "inspectionObjective": "Levantar anomalias no telhado",
  "inspectionDate": "2026-09-20",
  "inspectionResponsible": "Eng. Responsável",
  "isPast": false,
  "reportInfo": { "dronePilot": "Nome do piloto", "observer": "Nome do observador" }
}
```

- `inspectionObjective`, `inspectionDate` e `inspectionResponsible` são obrigatórios.
- `inspectionResponsible` é o responsável técnico, com seção própria no laudo. O piloto vai em `reportInfo.dronePilot`.
- `isPast: true` marca as inspeções criadas na Biblioteca: só guardam fotos, sem IA.
- `reportInfo` é opcional: `dronePilot`, `observer`, `requester`, `unitResponsible`, `unitContact`, `buildingYear`, `builtArea`, `roofTypology` e `address`. O que faltar vem do cadastro do projeto, quando existe. No `PUT`, substitui o conjunto inteiro.

### Registrar manutenção

```json
{
  "detectionIds": ["id-da-anomalia-1", "id-da-anomalia-2"],
  "status": "resolved",
  "maintenanceAt": "2026-09-25",
  "maintenanceResponsible": "Equipe de campo",
  "maintenanceNotes": "Telhas substituídas.",
  "maintenanceCost": 450.00
}
```

`detectionIds` e `status` (`pending` ou `resolved`) são obrigatórios. Os campos de manutenção omitidos são apagados do registro.

### Guardar fotos na Biblioteca

```json
{
  "images": [
    { "url": "https://firebasestorage.googleapis.com/.../foto1.jpg", "originalName": "foto1.jpg", "size": 2048576 }
  ]
}
```

### Laudo em PDF

`GET /projects/:projectId/report/pdf/inspections/:inspectionId` (membro) devolve o arquivo `relatorio-inspecao-<id>.pdf`.

---

## 7. Análise por IA

Inspeções com data futura são recusadas (`400`).

| Método e rota | Acesso | Descrição |
| :--- | :--- | :--- |
| `POST /projects/process-images` | Membro | Em `multipart/form-data`, com `projectId`, `inspectionId` e os arquivos. Analisa uma ou mais fotos e já grava o resultado na inspeção. Fotos repetidas são ignoradas. |
| `POST /projects/process-ortho` | Membro | Inicia a análise de um ortomosaico já enviado ao Storage. Responde `202` com o projeto. |

`process-images` responde quando termina:

```json
{
  "message": "Sucesso: 3 imagens processadas.",
  "reviewId": null,
  "warnings": ["O arquivo \"DJI_0001.JPG\" foi ignorado pois já existe nesta inspeção."]
}
```

Corpo de `process-ortho`:

```json
{
  "projectId": "...",
  "inspectionId": "...",
  "storagePath": "projects/<projeto>/inspections/<inspeção>/ortho/entrada-<uuid>.tif",
  "originalName": "voo.tif"
}
```

Durante a análise, `GET /projects/:id` traz `orthoJob` na inspeção, com `status` (etapa) e `progress` (0 a 100). No fim, o resultado entra em `orthoResults`; se falhar, o motivo fica em `orthoError`.

| Recusa | Motivo |
| :--- | :--- |
| `400` | Arquivo de outro tipo, fora da pasta de envio ou que não chegou ao Storage |
| `409` | Já existe uma análise em andamento na inspeção |
| `413` | Arquivo maior que 1 GB |
| `502` | A tarefa não pôde ser iniciada |

### Revisão antes de salvar

Se `process-images` for chamada sem `projectId` e `inspectionId`, nada é gravado: a resposta traz um `reviewId`. **Nenhuma tela usa este caminho hoje.**

| Método e rota | Descrição |
| :--- | :--- |
| `GET /projects/review/:reviewId` | Imagens e anomalias da revisão. |
| `GET /projects/review/:reviewId/images/:imageId` | Uma imagem. |
| `POST /projects/review/:reviewId/save` | Grava na inspeção: `{ "projectId": "...", "inspectionId": "..." }`. |

---

## 8. Biblioteca

Todas as rotas começam com `/projects/:projectId/library`. Os arquivos vão do navegador direto ao Storage; a API guarda os links e apaga o arquivo quando ele é excluído.

| Conteúdo | Adicionar (membro) | Excluir (admin) |
| :--- | :--- | :--- |
| CAD | `POST /cad` | `DELETE /cad/:fileId` |
| BIM | `POST /bim` | `DELETE /bim/:fileId` |
| Documentos extras | `POST /extra` | `DELETE /extra/:fileId` |

```json
{ "file": { "id": "...", "name": "planta.dwg", "url": "https://...", "size": 1024, "uploadedAt": "2026-09-28T10:30:00.000Z" } }
```

### Levantamentos fotogramétricos

| Método e rota | Acesso | Corpo |
| :--- | :--- | :--- |
| `POST /photogrammetry` | Membro | `{ "batch": { "id": "...", "date": "2026-08-15", "title": "...", "files": [] } }` |
| `PUT /photogrammetry/:batchId` | Membro | `title`, `date`, `responsible` e `description` |
| `POST /photogrammetry/:batchId/files` | Membro | `{ "files": [ ... ] }` |
| `DELETE /photogrammetry/:batchId` | Admin | |
| `DELETE /photogrammetry/:batchId/files/:fileId` | Admin | |

---

## 9. Serviço de IA

Chamado só pelo backend. Todas as rotas exigem `X-Service-Token` com o valor de `AI_SERVICE_TOKEN`; sem ele, a resposta é `401`. Localmente, sem a variável configurada, a chave não é exigida.

| Método e rota | Descrição |
| :--- | :--- |
| `POST /process-image/` | Analisa uma foto (campo `file`). A barra no final é obrigatória. |
| `POST /process-ortho/` | Só no uso local: abre a tarefa de ortomosaico em outro processo e responde `202`. Em produção, o backend inicia o Cloud Run Job direto. |
| `POST /generate-pdf` | Converte `{ "html": "..." }` em PDF A4. |
| `GET /switch-model/{best ou last}` | Troca o modelo em uso, só naquela instância e até ela reiniciar. |

### Resposta de `/process-image/`

```json
{
  "processed_image_base64": "/9j/4AAQSkZJRg...",
  "detections": [
    {
      "class_name": "C02",
      "confidence": 0.94,
      "box": { "x1": 120.5, "y1": 45.2, "x2": 260.1, "y2": 190.4 }
    }
  ]
}
```

O `class_name` é o nome gravado no modelo. O laudo converte esse nome no código e na descrição da anomalia (veja [`fluxo_inspecao.md`](fluxo_inspecao.md#tipos-de-anomalia)).
