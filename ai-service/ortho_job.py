# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Tarefa que analisa um ortomosaico do início ao fim.

Em produção roda como Cloud Run Job; localmente, como um processo aberto pelo serviço de IA.
Recebe na variável `ORTHO_TASK` um JSON com links temporários do Storage: `source` (leitura) e
`status`, `annotated`, `preview` e `result` (gravação). Não precisa de acesso ao banco nem ao backend.
"""

import asyncio
import json
import os
import sys
import tempfile
import time

import httpx

from ortho_processor import OrthoError, OrthoProcessor

TIMEOUT = httpx.Timeout(60.0, read=600.0, write=600.0)
ATTEMPTS = 3


def _retry(action):
    """Repete em caso de falha de rede ou do Storage."""
    for attempt in range(1, ATTEMPTS + 1):
        try:
            return action()
        except httpx.HTTPError as e:
            # O endereço tem a assinatura: não vai para o registro
            print(f"[IA] Falha no Storage (tentativa {attempt}): {type(e).__name__}")
            if attempt == ATTEMPTS:
                raise
            time.sleep(2 * attempt)


def download(url, path):
    """Baixa o arquivo aos poucos, sem carregar tudo na memória."""

    def run():
        with httpx.stream("GET", url, timeout=TIMEOUT) as response:
            response.raise_for_status()
            with open(path, "wb") as target:
                for chunk in response.iter_bytes(1024 * 1024):
                    target.write(chunk)

    _retry(run)


def upload(url, path, content_type):
    """Envia o arquivo aos poucos, informando o tamanho."""

    def run():
        with open(path, "rb") as source:
            headers = {"Content-Type": content_type, "Content-Length": str(os.path.getsize(path))}
            httpx.put(url, content=source, headers=headers, timeout=TIMEOUT).raise_for_status()

    _retry(run)


def upload_json(url, data):
    """Grava um JSON no Storage."""
    body = json.dumps(data).encode()
    headers = {"Content-Type": "application/json"}
    _retry(lambda: httpx.put(url, content=body, headers=headers, timeout=TIMEOUT).raise_for_status())


def send_status(task, state, message, progress=0):
    """Grava a etapa atual, que o backend mostra na tela."""
    upload_json(task["status"], {"state": state, "message": message, "progress": progress})


async def analyse(task, processor, folder):
    """Baixa, analisa, marca e envia o resultado."""
    source = os.path.join(folder, "entrada" + task["extension"])
    annotated = os.path.join(folder, "anotado" + task["extension"])
    preview = os.path.join(folder, "previa.jpg")

    async def on_progress(message, progress):
        try:
            send_status(task, "running", message, progress)
        except httpx.HTTPError:
            pass  # Uma falha ao informar a etapa não interrompe a análise

    await on_progress("Baixando o ortomosaico...", 1)
    download(task["source"], source)
    detections = await processor.process_ortho_async(source, on_progress)

    await on_progress("Gerando o ortomosaico com as marcações...", 92)
    processor.save_annotated_ortho(source, annotated, detections)
    processor.generate_preview(source, preview, detections)

    await on_progress("Salvando o resultado...", 96)
    upload(task["annotated"], annotated, task["contentType"])
    upload(task["preview"], preview, "image/jpeg")
    upload_json(task["result"], {"detections": detections})
    send_status(task, "done", "Análise concluída.", 100)
    print(f"[IA] Concluído: {len(detections)} anomalias.")


def run(task, processor):
    """Executa a tarefa. Em caso de erro, grava o motivo para o usuário e devolve False."""
    try:
        with tempfile.TemporaryDirectory() as folder:
            asyncio.run(analyse(task, processor, folder))
        return True
    except Exception as e:
        print(f"[IA] Erro na análise: {type(e).__name__}" + ("" if isinstance(e, httpx.HTTPError) else f": {e}"))
        message = str(e) if isinstance(e, OrthoError) else "A análise falhou. Tente enviar o arquivo de novo."
        send_status(task, "error", message)
        return False


if __name__ == "__main__":
    from model_paths import BEST_MODEL_PATH

    # Com o motivo já gravado não adianta repetir: sai sem erro. Se a tarefa cair, o Cloud Run tenta de novo
    run(json.loads(os.environ["ORTHO_TASK"]), OrthoProcessor(BEST_MODEL_PATH))
    sys.exit(0)
