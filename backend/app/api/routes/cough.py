from typing import Annotated

from fastapi import APIRouter, File, UploadFile

from app.core import config
from app.core.errors import APIError
from app.schemas.responses import CoughResponse, ErrorResponse
from app.services.cough_service import analyze_cough
from app.utils.files import save_upload

router = APIRouter(tags=["screening"])


@router.post(
    "/predict-cough",
    response_model=CoughResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)
def predict_cough(audio: Annotated[UploadFile | None, File()] = None):
    """Probability that a cough recording sounds abnormal."""
    if audio is None or not audio.filename:
        raise APIError(400, "No audio file provided")
    # Saved as .wav whatever the source format; the audio loader detects the real one.
    path = save_upload(audio, prefix="cough", suffix=".wav", max_bytes=config.MAX_AUDIO_BYTES)
    return analyze_cough(path)
