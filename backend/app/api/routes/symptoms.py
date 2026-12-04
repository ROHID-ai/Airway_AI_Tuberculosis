from fastapi import APIRouter

from app.core.errors import APIError
from app.schemas.requests import SymptomRequest
from app.schemas.responses import ErrorResponse, SymptomResponse
from app.services.symptom_scoring import calculate_symptom_score

router = APIRouter(tags=["screening"])


@router.post(
    "/submit-symptoms",
    response_model=SymptomResponse,
    responses={400: {"model": ErrorResponse}},
)
def submit_symptoms(payload: SymptomRequest | None = None):
    """Score the symptom form from 0 to 1."""
    if payload is None or not payload.model_fields_set:
        raise APIError(400, "Symptom data missing")
    return {"symptom_score": calculate_symptom_score(payload.model_dump()), "status": "success"}
