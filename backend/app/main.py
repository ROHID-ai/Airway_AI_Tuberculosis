"""FastAPI application factory."""
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.core import config
from app.core.errors import register_error_handlers

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")


def create_app() -> FastAPI:
    config.ensure_directories()

    app = FastAPI(
        title="Airway AI API",
        version="1.0.0",
        description="Respiratory screening from chest X-ray, cough audio and symptoms. "
                    "Screening aid only, not a medical diagnosis.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.ALLOWED_ORIGINS,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    app.include_router(api_router)
    # Generated heatmap images
    app.mount(config.XAI_URL_PREFIX, StaticFiles(directory=config.XAI_DIR), name="xai")
    if config.SERVE_FRONTEND:
        if not (config.FRONTEND_DIST / "index.html").is_file():
            raise RuntimeError("The frontend is not built. Start the app with: npm start")
        # Mounted last, so every API route above keeps priority
        app.mount("/", StaticFiles(directory=config.FRONTEND_DIST, html=True), name="frontend")
    return app


app = create_app()
