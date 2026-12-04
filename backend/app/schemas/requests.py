"""JSON bodies accepted by the API. Field names match what the frontend sends."""
from pydantic import BaseModel, ConfigDict


class SymptomRequest(BaseModel):
    # The form also sends the patient's name, age and city; scoring ignores them.
    model_config = ConfigDict(extra="allow")

    fever: bool | None = False
    weightLoss: bool | None = False
    nightSweats: bool | None = False
    chestPain: bool | None = False
    coughDuration: str | None = ""
    smokingStatus: str | None = ""


class FinalResultRequest(BaseModel):
    # An explicit null is rejected for the scores, so a missing value is never
    # silently treated as 0 ("Normal"). Only tb_prob may be null: TB not assessed.
    pneumonia_prob: float = 0.0
    tb_prob: float | None = None
    cough_prob: float = 0.0
    symptom_score: float = 0.0
    tb_confidence: str = "Unknown"
    pneumonia_confidence: str = "Unknown"
    heatmap_url: str = ""


class DiagnosticData(BaseModel):
    """The screening values the assistant may see.

    Every other field the frontend sends (patient name, age, file links) is
    dropped here and never reaches the chat provider.
    """

    finalDecision: str | None = None
    riskLevel: str | None = None
    finalRisk: float | None = None
    pneumoniaProbability: float | None = None
    tuberculosisProbability: float | None = None
    coughScore: float | None = None
    symptomScore: float | None = None


class ChatRequest(BaseModel):
    message: str = ""
    language: str = "en"
    diagnostic_data: DiagnosticData | None = None


class HospitalRequest(BaseModel):
    diagnosis: str | None = "Normal"
    confidence: float = 0.0
    city: str | None = ""
