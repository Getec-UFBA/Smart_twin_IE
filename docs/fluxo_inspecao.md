# Fluxo da inspeção

Da criação da inspeção ao laudo em PDF.

## Índice

1. [Visão geral](#1-visão-geral)
2. [Criar o projeto e a inspeção](#2-criar-o-projeto-e-a-inspeção)
3. [Enviar as imagens](#3-enviar-as-imagens)
4. [Análise do ortomosaico](#4-análise-do-ortomosaico)
5. [Anomalias e manutenção](#5-anomalias-e-manutenção)
6. [Laudo em PDF](#6-laudo-em-pdf)
7. [Projetos com IA e Biblioteca](#7-projetos-com-ia-e-biblioteca)

---

## 1. Visão geral

```text
Fotos ou ortomosaico do drone
        |
        v
Site (React)  -->  Backend (Express)  -->  Serviço de IA (YOLO)
                        |                        |
                        |   <-- anomalias e imagens marcadas
                        v
              Firestore (dados) e Storage (imagens)
                        |
                        v
        Anomalias  -->  Manutenção  -->  Laudo em PDF
```

---

## 2. Criar o projeto e a inspeção

Tela: [`frontend/src/pages/Projetos/`](../frontend/src/pages/Projetos) e [`frontend/src/pages/ProjectView/`](../frontend/src/pages/ProjectView).

1. Em **Projetos com IA**, qualquer membro cria o projeto da edificação.
2. Dentro do projeto, na lateral, cria a inspeção com tipo, objetivo, data e responsável técnico.
3. Os dados do laudo (piloto, observador, contato e outros) podem ser preenchidos na criação ou depois.

Uma inspeção com data futura fica agendada e só aceita imagens quando a data chega.

---

## 3. Enviar as imagens

### Fotos

1. O site envia as fotos para `POST /projects/process-images`.
2. O backend analisa uma por vez e grava cada foto marcada, com as anomalias, direto na inspeção.
3. Fotos repetidas são ignoradas. A comparação é pelo conteúdo, não pelo nome, porque drones repetem nomes entre voos.

### Ortomosaico

1. O site envia o arquivo (TIFF, JPG ou PNG, até 1 GB) direto ao Storage e chama `POST /projects/process-ortho`.
2. O backend inicia uma tarefa separada, o Cloud Run Job `ortho-job`, e entrega a ela links temporários para ler o arquivo e gravar o resultado.
3. A tarefa grava a etapa atual no Storage. A tela consulta o projeto a cada 5 segundos e mostra o andamento na inspeção.
4. A página pode ser fechada: o resultado entra na inspeção na próxima vez que o projeto for aberto.

Só há uma análise por vez em cada inspeção. A tarefa não acessa o banco nem chama o backend; por isso funciona igual no site local e no publicado.

---

## 4. Análise do ortomosaico

Código: [`ai-service/ortho_job.py`](../ai-service/ortho_job.py) e [`ai-service/ortho_processor.py`](../ai-service/ortho_processor.py). O modelo é um YOLO11x treinado para coberturas.

1. **Imagem inteira reduzida** para 2048 × 2048: encontra os defeitos grandes.
2. **Partes de 1024 × 1024** na resolução original: encontram os defeitos pequenos. Cada parte se sobrepõe 250 pixels à vizinha, para um defeito na borda não ser cortado ao meio. Partes só com fundo preto ou branco são puladas.
3. **Repetidas são removidas** (`_apply_nms`): quando duas marcações se sobrepõem demais, fica a de maior confiança.
4. **Coordenadas**: a posição em pixels vira posição geográfica, com os dados gravados no GeoTIFF.
5. **Imagens geradas**: o ortomosaico marcado e uma prévia JPG leve para o navegador.
6. **Entrega**: a tarefa grava as imagens e as anomalias no Storage, e o backend ([`OrthoService.ts`](../backend/src/services/OrthoService.ts)) as coloca na inspeção.

Se algo falhar, o motivo aparece na inspeção. Sem notícia da tarefa por 20 minutos, o backend considera que ela caiu e libera um novo envio.

### Tipos de anomalia

O laudo reconhece dez tipos. O modelo atual foi treinado só com os cinco primeiros.

| Código | Anomalia | O modelo atual detecta |
| :--- | :--- | :--- |
| C01 | Danos em telha | Sim |
| C02 | Deslocamento de telhas | Sim |
| C03 | Fissuras na laje | Sim |
| C04 | Corrosão ou deformação de calhas e rufos | Sim |
| C05 | Alçapão aberto ou danificado | Sim |
| C06 | Crescimento de vegetação | Não |
| C07 | Telhas em excesso | Não |
| C08 | Detritos no telhado | Não |
| C09 | Sujidade no telhado | Não |
| C10 | Acúmulo de biofilme | Não |

A relação entre o nome gravado no modelo e o código fica em `getClassInfo`, em [`ReportService.ts`](../backend/src/services/ReportService.ts).

---

## 5. Anomalias e manutenção

Código: [`frontend/src/components/MaintenanceFeedback/`](../frontend/src/components/MaintenanceFeedback).

As anomalias entram como pendentes assim que a análise termina. **Não há etapa de revisão no site**: o resultado da IA vai direto para a inspeção e deve ser conferido por um responsável antes de usar o laudo.

Na janela de manutenção, as anomalias aparecem agrupadas por tipo. Para cada tipo, registra-se:

- situação: pendente ou resolvida;
- data, responsável e observações do reparo.

Um tipo só aparece como resolvido quando todas as ocorrências dele estão resolvidas.

---

## 6. Laudo em PDF

Código: [`backend/src/services/ReportService.ts`](../backend/src/services/ReportService.ts).

1. O backend monta o laudo em HTML com os dados da inspeção e da edificação, o responsável técnico, o gráfico de anomalias por tipo e uma página para cada ortomosaico ou foto.
2. O serviço de IA converte o HTML em PDF com o Chromium. Se ele estiver fora do ar, o próprio backend converte.
3. O navegador baixa `relatorio-inspecao-<id>.pdf`.

O registro de manutenção não faz parte do laudo.

---

## 7. Projetos com IA e Biblioteca

| | Projetos com IA | Biblioteca |
| :--- | :--- | :--- |
| **Para quê** | Encontrar anomalias, acompanhar reparos e gerar laudos | Guardar e consultar arquivos |
| **IA** | Sim | Não |
| **Inspeções** | Criadas no projeto | Criadas na Biblioteca (`isPast: true`) |
| **Outros arquivos** | Não | CAD, BIM, fotogrametria e documentos extras |

As inspeções de Projetos com IA também aparecem na Biblioteca, só para consulta. O contrário não acontece: o que é criado na Biblioteca fica só nela.
