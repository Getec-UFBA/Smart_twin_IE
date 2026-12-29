# Banco de dados

Coleções e campos do Cloud Firestore. Os tipos oficiais estão em [`backend/src/models/`](../backend/src/models).

## Índice

1. [Coleções](#1-coleções)
2. [`users`](#2-users)
3. [`authorized_emails`](#3-authorized_emails)
4. [`projects`](#4-projects)
5. [Regras de acesso](#5-regras-de-acesso)
6. [Cópia de segurança](#6-cópia-de-segurança)

---

## 1. Coleções

| Coleção | ID do documento | Conteúdo |
| :--- | :--- | :--- |
| `users` | UID do Firebase Auth | Perfil e papel de cada pessoa |
| `authorized_emails` | E-mail em minúsculas | Papéis reservados antes do cadastro |
| `projects` | UUID | Edificações, com inspeções, anomalias e arquivos |

---

## 2. `users`

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | texto | UID do Firebase Auth. |
| `email` | texto | Em minúsculas. |
| `role` | texto | `admin` ou `user`. É este campo que vale para as permissões. |
| `name`, `company`, `bio` | texto | Opcionais. |
| `avatarUrl` | texto | Link da foto no Storage. |
| `createdAt` | data | Conclusão do cadastro. |

O tipo `IUser` ainda traz campos de pergunta de segurança e de recuperação de senha de uma versão antiga. A recuperação hoje é feita pelo Firebase Auth.

```json
{
  "id": "uid-de-exemplo",
  "email": "maria@exemplo.com",
  "name": "Maria Exemplo",
  "company": "GETEC UFBA",
  "role": "user"
}
```

---

## 3. `authorized_emails`

O cadastro é aberto. Esta coleção só serve para reservar um papel para alguém que ainda não tem conta. O papel vale quando a pessoa se cadastra com o e-mail verificado.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `role` | texto | `admin` ou `user`. |
| `status` | texto | `pending` (sem conta) ou `registered` (com conta). |
| `authorizedAt` | data | Quando o papel foi reservado. |
| `registeredAt` | data | Quando a pessoa concluiu o cadastro. |
| `uid` | texto | UID da conta, depois do cadastro. |

---

## 4. `projects`

Cada documento é uma edificação, com tudo o que pertence a ela.

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | texto | UUID gerado pelo backend. |
| `userId` | texto | UID de quem criou. |
| `name`, `address`, `type`, `responsible` | texto | Dados principais. |
| `buildingAcronym`, `buildingYear`, `builtArea` | texto | Sigla, ano e área em m². |
| `facadeTypology`, `roofTypology` | texto | Sistemas de fachada e de cobertura. |
| `unitDirector` | texto | Responsável pela unidade. |
| `coverImageUrl` | texto | Foto de capa. |
| `bimModelUrl` | texto | Modelo BIM principal. |
| `oae` | lista | Modelos BIM adicionais: `id`, `name` e `bimModelUrl`. |
| `modules` | objeto | `progress`, `security` e `maintenance`. |
| `onlyLibrary` | booleano | `true`: aparece só na Biblioteca. |
| `inspections` | lista | [Inspeções](#41-inspeção). |
| `cadFiles`, `bimFiles`, `extraFiles` | lista | [Arquivos da Biblioteca](#44-arquivos-da-biblioteca). |
| `photogrammetryProducts` | lista | [Lotes fotogramétricos](#44-arquivos-da-biblioteca). |

`omniverseLink` e `processedImages` existem no tipo, mas nenhuma tela os preenche.

> O Firestore aceita até 1 MB por documento. Como as inspeções e anomalias ficam dentro do projeto, uma edificação com milhares de anomalias pode chegar a esse limite.

### 4.1. Inspeção

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `id` | texto | UUID. |
| `inspectionType`, `inspectionObjective` | texto | Tipo e objetivo. |
| `inspectionDate` | texto | `AAAA-MM-DD`. |
| `inspectionResponsible` | texto | Responsável técnico. |
| `isPast` | booleano | `true`: criada na Biblioteca, sem IA. |
| `reportInfo` | objeto | Dados do laudo: `dronePilot`, `observer`, `requester`, `unitResponsible`, `unitContact`, `buildingYear`, `builtArea`, `roofTypology` e `address`. |
| `images` | lista | Fotos: `url`, `detections`, `originalName`, `hash` e `size`. |
| `orthoResults` | lista | Ortomosaicos: `url`, `previewUrl`, `detections`, `originalName` e `hash`. |
| `orthoJob` | objeto | Ortomosaico em análise (`id`, `originalName`, `source` e `startedAt`), ou `null`. |
| `orthoError` | texto | Motivo da falha da última análise de ortomosaico, ou `null`. |

### 4.2. Anomalia em foto

```json
{
  "id": "id-da-anomalia",
  "class_name": "C02",
  "confidence": 0.89,
  "box": { "x1": 150.2, "y1": 80.5, "x2": 320.0, "y2": 240.8 },
  "status": "resolved",
  "maintenanceAt": "2026-09-25",
  "maintenanceResponsible": "Equipe de campo",
  "maintenanceNotes": "Telhas reposicionadas.",
  "maintenanceCost": 1200.00
}
```

`box` está em pixels. `status` é `pending` ou `resolved`; os campos `maintenance...` só existem depois do registro de manutenção.

### 4.3. Anomalia em ortomosaico

Tem os mesmos campos, com `pixel_box` no lugar de `box` e a posição geográfica:

```json
{
  "pixel_box": { "x1": 5420.0, "y1": 3110.0, "x2": 5680.0, "y2": 3390.0 },
  "geo_box": { "lat1": -12.971520, "lon1": -38.512410, "lat2": -12.971590, "lon2": -38.512490 },
  "center": { "lat": -12.971555, "lon": -38.512450 }
}
```

### 4.4. Arquivos da Biblioteca

Arquivo (CAD, BIM, documento extra ou item de um lote):

```json
{
  "id": "id-do-arquivo",
  "name": "planta_terreo.dwg",
  "url": "https://firebasestorage.googleapis.com/.../planta_terreo.dwg",
  "size": 1458920,
  "uploadedAt": "2026-09-28T10:30:00.000Z",
  "format": "dwg",
  "category": "Arquitetura"
}
```

Lote fotogramétrico: `id`, `date`, `title`, `responsible`, `description` e `files`, uma lista de arquivos como o de cima.

---

## 5. Regras de acesso

O arquivo oficial é [`firestore.rules`](../firestore.rules), publicado pelo `deploy_fix.sh`.

- O navegador só lê o perfil de quem está logado (`users/{uid}`).
- Todo o resto é negado ao navegador e passa pela API, que confere as permissões e acessa o banco com o Firebase Admin.

**Não** libere leitura ou escrita para todos os usuários autenticados: o cadastro é aberto, e qualquer pessoa teria acesso ao banco inteiro.

---

## 6. Cópia de segurança

Exportar:

```bash
gcloud firestore export gs://smart-twins-ie.firebasestorage.app/backups/backup-$(date +%Y%m%d) --project smart-twins-ie
```

Importar em outro projeto:

```bash
gcloud firestore import gs://smart-twins-ie.firebasestorage.app/backups/backup-DATA --project ID-DO-NOVO-PROJETO
```
