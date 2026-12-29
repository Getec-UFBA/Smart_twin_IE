#!/bin/bash
# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

set -e

SCRIPT_DIR=$( cd -- "$( dirname -- "${BASH_SOURCE[0]}" )" &> /dev/null && pwd )
PROJECT_ID="smart-twins-ie"
REGION="us-central1"

echo "=========================================="
echo "Iniciando Deploy do AI Service (Cloud Run)"
echo "Projeto: $PROJECT_ID | Regiao: $REGION"
echo "=========================================="

# Garante que o gcloud use o projeto correto
gcloud config set project "$PROJECT_ID"

echo "[1/3] Enviando codigo para o Cloud Build e implantando no Cloud Run..."
gcloud run deploy ai-service \
  --source "$SCRIPT_DIR/ai-service" \
  --region "$REGION" \
  --allow-unauthenticated \
  --memory 8Gi \
  --cpu 4 \
  --timeout 900 \
  --concurrency 1 \
  --set-secrets AI_SERVICE_TOKEN=AI_SERVICE_TOKEN:latest \
  --project "$PROJECT_ID"

echo "[2/3] Publicando a tarefa de ortomosaicos (Cloud Run Job)..."
# Usa a mesma imagem do serviço, com uma conta sem nenhuma permissão: ela só recebe links temporários
JOB_ACCOUNT="ortho-job@$PROJECT_ID.iam.gserviceaccount.com"
if ! gcloud iam service-accounts describe "$JOB_ACCOUNT" --project "$PROJECT_ID" > /dev/null 2>&1; then
  gcloud iam service-accounts create ortho-job --display-name "Tarefa de ortomosaicos" --project "$PROJECT_ID"
  sleep 15 # A conta nova demora um pouco para ser reconhecida
fi
IMAGE=$(gcloud run services describe ai-service --region "$REGION" --project "$PROJECT_ID" \
  --format 'value(spec.template.spec.containers[0].image)')
gcloud run jobs deploy ortho-job \
  --image "$IMAGE" \
  --command python \
  --args ortho_job.py \
  --region "$REGION" \
  --memory 8Gi \
  --cpu 4 \
  --task-timeout 7200 \
  --max-retries 1 \
  --service-account "$JOB_ACCOUNT" \
  --project "$PROJECT_ID"

echo "[3/3] Autorizando o backend a iniciar a tarefa..."
BACKEND_ACCOUNT=$(grep '^FIREBASE_CLIENT_EMAIL=' "$SCRIPT_DIR/backend/.env" | cut -d'=' -f2- | tr -d '"\r')
gcloud run jobs add-iam-policy-binding ortho-job \
  --member "serviceAccount:$BACKEND_ACCOUNT" \
  --role roles/run.jobsExecutorWithOverrides \
  --region "$REGION" \
  --project "$PROJECT_ID"

echo "=========================================="
echo "Deploy do AI Service concluido com sucesso!"
echo "=========================================="
