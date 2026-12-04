from typing import Annotated

from fastapi import APIRouter, File, UploadFile

from app.core import config
from app.core.errors import APIError
from app.schemas.responses import ErrorResponse, XrayResponse
from app.services.xray_service import analyze_xray
from app.utils.files import save_upload

router = APIRouter(tags=["screening"])


@router.post(
    "/predict-xray",
    response_model=XrayResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}},
)
def predict_xray(xray: Annotated[UploadFile | None, File()] = None):
    """Pneumonia and tuberculosis probabilities with Grad-CAM heatmaps."""
    if xray is None or not xray.filename:
        raise APIError(400, "No xray file provided")
    path = save_upload(xray, prefix="xray", suffix=".png", max_bytes=config.MAX_XRAY_BYTES)
    return analyze_xray(path)
