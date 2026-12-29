# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Testes das rotas e da troca de modelo."""

import json
from unittest.mock import patch

import pytest

# Evita o carregamento real de pesos do modelo durante os testes
with patch("ultralytics.YOLO"):
    from fastapi.testclient import TestClient

    from main import app


@pytest.fixture
def client():
    """Cliente HTTP ligado à API."""
    return TestClient(app)


def test_switch_model_endpoints(client):
    """Troca entre os modelos conhecidos e recusa os demais."""
    response = client.get("/switch-model/best")
    assert response.status_code == 200
    assert response.json() == {"message": "Switched to 'best'."}

    response = client.get("/switch-model/last")
    assert response.status_code == 200
    assert response.json() == {"message": "Switched to 'last'."}

    response = client.get("/switch-model/unknown_model")
    assert response.status_code == 200
    assert response.json() == {"message": "Invalid model."}


def test_process_ortho_abre_a_tarefa_em_outro_processo(client):
    """Responde na hora e repassa os links à tarefa."""
    with patch("main.subprocess.Popen") as popen:
        response = client.post("/process-ortho/", json={"source": "http://storage/entrada"})
    assert response.status_code == 202
    assert json.loads(popen.call_args.kwargs["env"]["ORTHO_TASK"]) == {"source": "http://storage/entrada"}


def test_process_ortho_recusa_pedido_sem_tarefa(client):
    """Recusa o pedido sem corpo."""
    assert client.post("/process-ortho/").status_code == 422
