import hmac
import os

from starlette.responses import JSONResponse


class ServiceTokenMiddleware:
    """Exige o cabecalho X-Service-Token em todas as rotas HTTP, inclusive /outputs.

    Middleware ASGI puro: rejeita antes de ler o corpo e nao interfere nas BackgroundTasks.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        expected = os.getenv("AI_SERVICE_TOKEN", "").strip().encode()
        if not expected:
            # K_SERVICE e definido pelo Cloud Run: em producao, sem token, nada e atendido.
            if os.getenv("K_SERVICE"):
                await JSONResponse({"error": "AI_SERVICE_TOKEN nao configurado."}, 503)(scope, receive, send)
                return
        elif not hmac.compare_digest(dict(scope["headers"]).get(b"x-service-token", b""), expected):
            await JSONResponse({"error": "Nao autorizado."}, 401)(scope, receive, send)
            return

        await self.app(scope, receive, send)
