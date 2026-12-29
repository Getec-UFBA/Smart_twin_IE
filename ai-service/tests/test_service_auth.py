# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Testes da chave entre o backend e o serviço de IA."""

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

# Evita o carregamento real de pesos do modelo durante os testes
with patch("ultralytics.YOLO"), patch("ortho_processor.OrthoProcessor"):
    from fastapi.testclient import TestClient

    import main

ROUTES = [
    ("GET", "/switch-model/best"),
    ("POST", "/process-image/"),
    ("POST", "/process-ortho/"),
    ("POST", "/generate-pdf"),
    ("GET", "/outputs/qualquer.jpg"),
    ("GET", "/docs"),
]


@pytest.fixture
def client():
    """Cliente HTTP ligado à API."""
    return TestClient(main.app)


@pytest.mark.parametrize("method,path", ROUTES)
def test_recusa_sem_token_ou_com_token_errado(client, monkeypatch, method, path):
    """Responde 401 em todas as rotas quando a chave falta ou está errada."""
    monkeypatch.setenv("AI_SERVICE_TOKEN", "segredo")
    assert client.request(method, path).status_code == 401
    assert client.request(method, path, headers={"X-Service-Token": "errado"}).status_code == 401


def test_aceita_token_correto(client, monkeypatch):
    """Atende quando a chave está certa."""
    monkeypatch.setenv("AI_SERVICE_TOKEN", "segredo")
    response = client.get("/switch-model/best", headers={"X-Service-Token": "segredo"})
    assert response.status_code == 200


def test_em_producao_sem_token_configurado_nada_e_atendido(client, monkeypatch):
    """Bloqueia tudo no Cloud Run se a chave não foi configurada."""
    monkeypatch.delenv("AI_SERVICE_TOKEN", raising=False)
    monkeypatch.setenv("K_SERVICE", "ai-service")
    assert client.get("/switch-model/best").status_code == 503


def test_status_ping_envia_assinatura_do_callback():
    """Envia a assinatura do backend junto com o andamento."""
    http = MagicMock()
    http.post = AsyncMock()
    with patch.object(main.httpx, "AsyncClient") as async_client:
        async_client.return_value.__aenter__.return_value = http
        asyncio.run(main.send_status_ping("http://api/projects/ortho-callback", "p1", "i1", "ok", "assinatura"))

    assert http.post.call_args.args[0] == "http://api/projects/ortho-status"
    assert http.post.call_args.kwargs["headers"] == {"X-Callback-Token": "assinatura"}
