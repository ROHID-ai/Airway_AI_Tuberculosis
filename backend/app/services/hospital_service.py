"""Hospital recommendations from the bundled Tamil Nadu list."""
import json
import logging
from functools import lru_cache

from app.core import config

logger = logging.getLogger(__name__)

_LUNG_DIAGNOSES = {"Pneumonia", "Tuberculosis", "TB + Pneumonia"}
_LIMIT = 5


@lru_cache(maxsize=1)
def load_hospitals() -> tuple[dict, ...]:
    path = config.DATA_DIR / "tamil_nadu_hospitals.json"
    try:
        return tuple(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        logger.exception("Could not load hospital data from %s", path)
        return ()


def recommend_hospitals(city: str | None, diagnosis: str | None) -> list[dict]:
    """Up to five hospitals: same city first, lung specialists for lung findings,
    ordered by emergency cover and then rating."""
    hospitals = load_hospitals()
    city = (city or "").strip().lower()
    diagnosis = (diagnosis or "Normal").strip()

    nearby = [h for h in hospitals if h.get("city", "").lower() == city] or list(hospitals)

    if diagnosis in _LUNG_DIAGNOSES:
        reason = "Best for lung-related treatment"
        specialists = [
            h for h in nearby
            if any("pulmonology" in s.lower() for s in h.get("specialties", []))
        ]
        matches = specialists or nearby
    else:
        reason = "General healthcare evaluation"
        matches = nearby

    ranked = sorted(
        matches,
        key=lambda h: (h.get("emergency_available", False), h.get("rating", 0)),
        reverse=True,
    )
    return [
        {
            "name": h.get("hospital_name", "Unknown Hospital"),
            "city": h.get("city", ""),
            "area": h.get("area", ""),
            "rating": h.get("rating", 0),
            "emergency": h.get("emergency_available", False),
            "contact": h.get("contact", "Contact not available"),
            "reason": reason,
        }
        for h in ranked[:_LIMIT]
    ]


def build_recommendation(city: str | None, diagnosis: str | None, confidence: float) -> dict:
    """The /hospital-recommendation response. confidence is the fused risk, 0 to 1."""
    hospitals = recommend_hospitals(city, diagnosis)
    if hospitals:
        hospitals[0]["status"] = "Top Recommended"
    return {
        "recommended_hospitals": hospitals,
        "alert": "Immediate medical attention recommended" if confidence > 0.7 else "",
        "status": "success",
    }
