# © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

"""Autenticação entre o backend e o serviço de IA."""

import hmac
import os

from starlette.responses import JSONResponse


class ServiceTokenMiddleware:
    """Exige o cabeçalho X-Service-Token em todas as rotas HTTP, inclusive /outputs.

    Middleware ASGI puro: rejeita antes de ler o corpo e não interfere nas BackgroundTasks.
    """

    def __init__(self, app):
        """Guarda a aplicação que recebe as requisições autorizadas."""
        self.app = app

    async def __call__(self, scope, receive, send):
        """Confere a chave e repassa a requisição, ou responde 401 (503 se faltar configurar)."""
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        expected = os.getenv("AI_SERVICE_TOKEN", "").strip().encode()
        if not expected:
            # K_SERVICE é definido pelo Cloud Run: em produção, sem token, nada é atendido
            if os.getenv("K_SERVICE"):
                await JSONResponse({"error": "AI_SERVICE_TOKEN nao configurado."}, 503)(scope, receive, send)
                return
        elif not hmac.compare_digest(dict(scope["headers"]).get(b"x-service-token", b""), expected):
            await JSONResponse({"error": "Nao autorizado."}, 401)(scope, receive, send)
            return

        await self.app(scope, receive, send)
