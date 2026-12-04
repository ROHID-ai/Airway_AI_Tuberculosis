import json

from fastapi import APIRouter

from app.core import config

router = APIRouter(tags=["system"])


@router.get("/api/metrics")
def metrics() -> dict[str, dict[str, str]]:
    """Model metrics as written in data/model_metrics.json (not computed here)."""
    return json.loads((config.DATA_DIR / "model_metrics.json").read_text(encoding="utf-8"))
