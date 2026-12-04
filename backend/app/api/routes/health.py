from fastapi import APIRouter

from app.core import config
from app.ml import cough_classifier, xray_models
from app.schemas.responses import HealthResponse

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health():
    """Whether the server is up and which models loaded."""
    return {
        "status": "ok",
        "models": {
            "pneumonia": xray_models.pneumonia_model is not None,
            "tuberculosis": xray_models.tb_model is not None,
            "cough": cough_classifier.cough_model is not None,
        },
        "chat_configured": bool(config.GROQ_API_KEY),
    }
