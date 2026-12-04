"""Chest X-ray analysis: validation, both models, diagnosis rules and heatmaps."""
import logging
import threading
from pathlib import Path

from app.core.errors import APIError
from app.ml import xray_models
from app.validators.xray import verify_chest_xray

logger = logging.getLogger(__name__)

DETECTED = 0.60       # a model at or above this reports its disease
BOTH_ELEVATED = 0.30  # both models at or above this are reported as mixed

# The Keras models are shared between worker threads, so analyse one image at a time.
_inference_lock = threading.Lock()


def classify(pneu_prob: float, tb_prob: float | None) -> tuple[str, str]:
    """Return (diagnosis, heatmap_type). tb_prob is None when TB was not assessed."""
    tb_score = tb_prob if tb_prob is not None else 0.0
    if pneu_prob >= DETECTED and tb_score >= DETECTED:
        return "TB + Pneumonia", "RED+GREEN"
    if pneu_prob >= DETECTED and pneu_prob >= tb_score:
        return "Pneumonia", "RED"
    if tb_score >= DETECTED and tb_score > pneu_prob:
        return "TB", "GREEN"
    if pneu_prob >= BOTH_ELEVATED and tb_score >= BOTH_ELEVATED:
        return "Mixed (Pneumonia + TB)", "RED+GREEN"
    if tb_prob is None:
        return "Inconclusive (TB not assessed)", "BLUE"
    return "Normal", "BLUE"


def finding_status(probability: float | None) -> str:
    if probability is None:
        return "not_assessed"
    if probability >= DETECTED:
        return "detected"
    if probability >= BOTH_ELEVATED:
        return "borderline"
    return "not_detected"


def describe_finding(disease: str, result: dict) -> dict:
    """What one X-ray model reported for this image."""
    return {
        "disease": disease,
        "probability": result["prob"],
        "status": finding_status(result["prob"]),
        "certainty": result["confidence_level"],
        "heatmap_url": result["heatmap_url"],
        "attention": result.get("attention"),
    }


def analyze_xray(path: Path) -> dict:
    """Analyse a saved upload and build the /predict-xray response."""
    try:
        is_valid, reason = verify_chest_xray(str(path))
        if not is_valid:
            logger.info("X-ray rejected: %s", reason)
            raise APIError(400, "Invalid Image", reason)
        with _inference_lock:
            return _run_models(path)
    except APIError:
        raise
    except Exception as exc:
        logger.exception("X-ray inference failed")
        raise APIError(500, "Model inference failed") from exc


def _run_models(path: Path) -> dict:
    pneu = xray_models.predict_pneumonia_with_heatmap(str(path), path.name)
    tb = xray_models.predict_tb_with_heatmap(str(path), path.name)

    pneu_prob = pneu["prob"]
    tb_prob = tb["prob"]  # None when no TB model is installed
    tb_score = tb_prob if tb_prob is not None else 0.0  # for comparisons only
    tb_text = f"{tb_prob * 100:.1f}%" if tb_prob is not None else "not assessed"
    diagnosis, heatmap_type = classify(pneu_prob, tb_prob)

    combined = ""
    if heatmap_type == "RED+GREEN":
        combined = xray_models.generate_combined_heatmap(str(path), path.name, pneu_prob, tb_prob)
        heatmap_url = combined or pneu["heatmap_url"]
        region = f"Pneumonia: {pneu['heatmap_region']}; TB: {tb['heatmap_region']}"
        disease = f"Pneumonia ({pneu_prob * 100:.1f}%) + TB ({tb_prob * 100:.1f}%)"
    else:
        leading = pneu if pneu_prob >= tb_score else tb
        heatmap_url = leading["heatmap_url"]
        region = leading["heatmap_region"]
        disease = leading["heatmap_disease"]

    logger.info("X-ray %s: pneumonia=%.4f tb=%s -> %s", path.name, pneu_prob, tb_text, diagnosis)

    return {
        "pneumonia": pneu_prob,
        "tuberculosis": tb_prob,
        "diagnosis": diagnosis,
        "pneumonia_probability": pneu_prob,
        "tuberculosis_probability": tb_prob,
        "tb_available": tb_prob is not None,
        "normal_probability": max(0.0, 1.0 - max(pneu_prob, tb_score)),
        "pneumonia_confidence": pneu["confidence_level"],
        "tb_confidence": tb["confidence_level"],
        "heatmap_type": heatmap_type,
        "heatmap_generated": heatmap_url != "",
        "message": (f"Diagnosis: {diagnosis} | Pneumonia: {pneu_prob * 100:.1f}% | "
                    f"TB: {tb_text} | Heatmap color: {heatmap_type}"),
        "heatmap_url": heatmap_url,
        "heatmap_region": region,
        "heatmap_disease": disease,
        "pneu_heatmap_url": pneu["heatmap_url"],
        "tb_heatmap_url": tb["heatmap_url"],
        "combined_heatmap_url": combined,
        "findings": [describe_finding("pneumonia", pneu), describe_finding("tuberculosis", tb)],
        "status": "success",
    }
