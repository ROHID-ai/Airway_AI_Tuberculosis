from fastapi import APIRouter

from app.core.errors import APIError
from app.schemas.requests import HospitalRequest
from app.schemas.responses import ErrorResponse, HospitalResponse
from app.services.hospital_service import build_recommendation

router = APIRouter(tags=["hospitals"])


@router.post(
    "/hospital-recommendation",
    response_model=HospitalResponse,
    response_model_exclude_unset=True,
    responses={400: {"model": ErrorResponse}},
)
def hospital_recommendation(payload: HospitalRequest | None = None):
    """Suggest hospitals for the diagnosis and city."""
    if payload is None or not payload.model_fields_set:
        raise APIError(400, "Request data missing")
    return build_recommendation(payload.city, payload.diagnosis, payload.confidence)
