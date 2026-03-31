from fastapi import FastAPI
from app.routes import suggestions


def create_app() -> FastAPI:
    app = FastAPI(title="Mirrorball LLM Service", version="0.1.0")
    app.include_router(suggestions.router, prefix="/v1")
    return app


app = create_app()
