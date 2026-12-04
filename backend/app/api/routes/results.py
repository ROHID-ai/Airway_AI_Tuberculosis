import logging

from fastapi import APIRouter

from app.core.errors import APIError
from app.schemas.requests import FinalResultRequest
from app.schemas.responses import ErrorResponse, FusionResponse
from app.services.fusion import late_fusion

router = APIRouter(tags=["screening"])
logger = logging.getLogger(__name__)


@router.post(
    "/final-result",
    response_model=FusionResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)
def final_result(payload: FinalResultRequest | None = None):
    """Combine X-ray, cough and symptom scores into one result."""
    if payload is None or not payload.model_fields_set:
        raise APIError(400, "Request data missing")
    try:
        return late_fusion(
            pneumonia_prob=payload.pneumonia_prob,
            tb_prob=payload.tb_prob,
            cough_prob=payload.cough_prob,
            symptom_score=payload.symptom_score,
            tb_confidence=payload.tb_confidence,
            pneumonia_confidence=payload.pneumonia_confidence,
            xai_heatmap_url=payload.heatmap_url,
        )
    except Exception as exc:
        logger.exception("Fusion failed")
        raise APIError(500, "Fusion failed", str(exc)) from exc
