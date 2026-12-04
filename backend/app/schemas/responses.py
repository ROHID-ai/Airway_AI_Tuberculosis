"""JSON bodies returned by the API."""
from typing import Literal

from pydantic import BaseModel


class ErrorResponse(BaseModel):
    error: str
    details: str | None = None


class HealthResponse(BaseModel):
    status: str
    models: dict[str, bool]
    chat_configured: bool


class Attention(BaseModel):
    """Where a model looked, measured on its attention map (fractions of 1)."""
    zone: Literal["upper", "middle", "lower"]
    side: Literal["left", "right", "both"]  # of the image
    coverage: float                         # share of the image in strong focus
    zones: dict[str, float]                 # share of attention per zone


class XrayFinding(BaseModel):
    disease: Literal["pneumonia", "tuberculosis"]
    probability: float | None
    status: Literal["detected", "borderline", "not_detected", "not_assessed"]
    certainty: str
    heatmap_url: str
    attention: Attention | None = None


class XrayResponse(BaseModel):
    pneumonia: float
    tuberculosis: float | None  # None when no TB model is installed
    diagnosis: str
    pneumonia_probability: float
    tuberculosis_probability: float | None
    tb_available: bool
    normal_probability: float
    pneumonia_confidence: str
    tb_confidence: str
    heatmap_type: str
    heatmap_generated: bool
    message: str
    heatmap_url: str
    heatmap_region: str
    heatmap_disease: str
    pneu_heatmap_url: str
    tb_heatmap_url: str
    combined_heatmap_url: str  # empty unless both heatmaps were merged
    findings: list[XrayFinding]
    status: str


class CoughResponse(BaseModel):
    cough_probability: float
    confidence: str
    message: str
    status: str


class SymptomResponse(BaseModel):
    symptom_score: float
    status: str


class XrayPrediction(BaseModel):
    pneumonia: float
    tuberculosis: float | None


class DiseaseBreakdown(BaseModel):
    risk: str
    probability: float | None
    confidence: str


class FusionResponse(BaseModel):
    risk_level: str
    risk_label: str
    fusion_score: float
    primary_suspicion: str
    recommendation: str
    xray_prediction: XrayPrediction
    audio_prediction: float
    symptom_score: float
    final_risk: float
    diagnosis: str
    xai_heatmap_url: str
    clinical_message: str
    awareness: list[str]
    Pneumonia: DiseaseBreakdown
    TB: DiseaseBreakdown


class ChatResponse(BaseModel):
    reply: str


class Hospital(BaseModel):
    name: str
    city: str
    area: str
    rating: float
    emergency: bool
    contact: str
    reason: str
    status: str | None = None  # set on the first (recommended) hospital only


class HospitalResponse(BaseModel):
    recommended_hospitals: list[Hospital]
    alert: str
    status: str
