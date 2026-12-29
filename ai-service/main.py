# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""API do serviço de IA: detecção de anomalias em fotos e ortomosaicos e geração do laudo em PDF."""

import base64
import json
import os
import subprocess
import sys

import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel
from ultralytics import YOLO

from model_paths import BEST_MODEL_PATH, LAST_MODEL_PATH
from service_auth import ServiceTokenMiddleware

try:
    from playwright.async_api import async_playwright

    PLAYWRIGHT_AVAILABLE = True
except ImportError:
    PLAYWRIGHT_AVAILABLE = False

app = FastAPI()
app.add_middleware(ServiceTokenMiddleware)

script_dir = os.path.dirname(os.path.realpath(__file__))

model_best = YOLO(BEST_MODEL_PATH)
model_last = YOLO(LAST_MODEL_PATH)
model = model_best


@app.post("/process-image/")
async def process_image(file: UploadFile = File(...)):
    """Analisa uma foto e devolve as anomalias e a imagem marcada, em base64."""
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    results = model(img)
    detections_data = []
    if results and results[0].boxes:
        for box in results[0].boxes:
            x1, y1, x2, y2 = map(float, box.xyxy[0])
            detections_data.append(
                {
                    "class_name": model.names[int(box.cls[0])],
                    "confidence": float(box.conf[0]),
                    "box": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
                }
            )
    annotated_img = results[0].plot()
    _, encoded_img = cv2.imencode(".jpg", annotated_img, [int(cv2.IMWRITE_JPEG_QUALITY), 70])
    return JSONResponse(
        content={
            "processed_image_base64": base64.b64encode(encoded_img.tobytes()).decode("utf-8"),
            "detections": detections_data,
        }
    )


@app.post("/process-ortho/", status_code=202)
async def process_ortho(task: dict):
    """Abre a tarefa de ortomosaico em outro processo, só no uso local.

    Em produção, o backend inicia o Cloud Run Job direto: aqui a CPU é cortada depois da resposta.
    """
    subprocess.Popen(
        [sys.executable, os.path.join(script_dir, "ortho_job.py")], env={**os.environ, "ORTHO_TASK": json.dumps(task)}
    )
    return {"message": "Processamento iniciado."}


@app.get("/switch-model/{model_name}")
async def switch_model(model_name: str):
    """Troca o modelo em uso entre `best` e `last`, só nesta instância e até ela reiniciar."""
    global model
    if model_name.lower() == "best":
        model = model_best
        return {"message": "Switched to 'best'."}
    elif model_name.lower() == "last":
        model = model_last
        return {"message": "Switched to 'last'."}
    return {"message": "Invalid model."}


class PdfReportRequest(BaseModel):
    """HTML completo do laudo, montado pelo backend."""

    html: str


@app.post("/generate-pdf")
async def generate_pdf(payload: PdfReportRequest):
    """Gera o PDF A4 a partir do HTML do laudo, com o Chromium."""
    if not PLAYWRIGHT_AVAILABLE:
        return JSONResponse(
            status_code=500, content={"error": "Playwright/Chromium não está instalado neste ambiente."}
        )

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
                "--no-first-run",
                "--single-process",
            ],
        )
        try:
            page = await browser.new_page()
            page.set_default_timeout(180000)
            await page.set_content(payload.html, wait_until="networkidle", timeout=180000)

            # O laudo avisa quando terminou de desenhar as marcações; sem o aviso, segue assim mesmo
            try:
                await page.wait_for_function("window.renderComplete === true", timeout=15000)
            except Exception:
                pass

            pdf_bytes = await page.pdf(
                format="A4",
                print_background=True,
                margin={"top": "0px", "bottom": "0px", "left": "0px", "right": "0px"},
            )
            return Response(
                content=pdf_bytes,
                media_type="application/pdf",
                headers={"Content-Disposition": "attachment; filename=relatorio.pdf"},
            )
        finally:
            await browser.close()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8001)
