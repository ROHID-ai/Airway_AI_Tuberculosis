"""Cough audio analysis: validation and the classifier."""
import logging
from pathlib import Path

from app.core.errors import APIError
from app.ml import cough_classifier
from app.validators.audio import verify_cough_audio

logger = logging.getLogger(__name__)

_UNREADABLE = ("Could not analyze this audio file. "
               "Please upload a valid WAV, MP3 or WebM cough recording.")


def analyze_cough(path: Path) -> dict:
    """Analyse a saved upload and build the /predict-cough response."""
    try:
        is_valid, reason = verify_cough_audio(str(path))
        if not is_valid:
            logger.info("Audio rejected: %s", reason)
            raise APIError(400, f"Cough audio rejected: {reason}")

        result = cough_classifier.predict_cough(str(path))
        if "error" in result:
            logger.warning("Cough analysis failed: %s", result["error"])
            if result["error"] == "Model missing":
                raise APIError(500, "Cough model could not be loaded on the server.")
            raise APIError(400, _UNREADABLE)
    except APIError:
        raise
    except Exception as exc:
        logger.exception("Cough analysis failed")
        raise APIError(500, str(exc)) from exc

    return {
        "cough_probability": result["prob"],
        "confidence": result.get("confidence_level", "Unknown"),
        "message": "Analysis complete",
        "status": "success",
    }
