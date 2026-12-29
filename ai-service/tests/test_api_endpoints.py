# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Testes das rotas e da troca de modelo."""

from unittest.mock import patch

import pytest

# Evita o carregamento real de pesos do modelo durante os testes
with patch("ultralytics.YOLO"), patch("ortho_processor.OrthoProcessor"):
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


def test_process_ortho_requires_fields(client):
    """Recusa o envio sem arquivo e sem identificação da inspeção."""
    # Requisição sem arquivo e sem campos obrigatórios deve falhar com 422 Unprocessable Entity
    response = client.post("/process-ortho/", data={})
    assert response.status_code == 422
