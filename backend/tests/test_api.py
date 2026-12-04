"""API behaviour. These check the plumbing and rules, not model accuracy."""
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.core import config
from app.ml import xray_models
from app.main import create_app
from app.ml.gradcam import measure_attention
from app.schemas.requests import ChatRequest
from app.services import chat_service
from app.services.xray_service import classify, finding_status

needs_tb_model = pytest.mark.skipif(xray_models.tb_model is None, reason="TB model file not present")


# ---- system -----------------------------------------------------------------

def test_health(client):
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["models"]["pneumonia"] and body["models"]["cough"]
    assert body["chat_configured"] is False


def test_metrics(client):
    assert set(client.get("/api/metrics").json()) == {"Pneumonia", "Tuberculosis", "Cough_Audio"}


def test_cors_allows_only_the_frontend(client):
    allowed = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    other = client.get("/health", headers={"Origin": "http://example.com"})
    assert "access-control-allow-origin" not in other.headers


def test_one_server_mode_delivers_the_app_and_the_api(monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<!doctype html><title>app</title>")
    monkeypatch.setattr(config, "SERVE_FRONTEND", True)
    monkeypatch.setattr(config, "FRONTEND_DIST", tmp_path)
    single = TestClient(create_app())
    assert "<title>app</title>" in single.get("/").text
    assert single.get("/health").json()["status"] == "ok"
    assert single.post("/chat", json={"message": ""}).status_code == 400


def test_one_server_mode_explains_a_missing_build(monkeypatch, tmp_path):
    monkeypatch.setattr(config, "SERVE_FRONTEND", True)
    monkeypatch.setattr(config, "FRONTEND_DIST", tmp_path)
    with pytest.raises(RuntimeError, match="npm start"):
        create_app()


def test_api_alone_does_not_serve_pages(client):
    assert client.get("/").status_code == 404


# ---- X-ray ------------------------------------------------------------------

@pytest.mark.parametrize("pneumonia, tb, expected", [
    (0.9, 0.9, ("TB + Pneumonia", "RED+GREEN")),
    (0.9, 0.2, ("Pneumonia", "RED")),
    (0.2, 0.9, ("TB", "GREEN")),
    (0.4, 0.4, ("Mixed (Pneumonia + TB)", "RED+GREEN")),
    (0.1, 0.1, ("Normal", "BLUE")),
    (0.1, None, ("Inconclusive (TB not assessed)", "BLUE")),
])
def test_diagnosis_rules(pneumonia, tb, expected):
    assert classify(pneumonia, tb) == expected


def test_xray_requires_a_file(client):
    response = client.post("/predict-xray")
    assert response.status_code == 400
    assert response.json() == {"error": "No xray file provided"}


def test_xray_rejects_colour_photo(client, colour_image):
    response = client.post("/predict-xray", files={"xray": ("photo.png", colour_image)})
    assert response.status_code == 400
    assert response.json()["error"] == "Invalid Image"


def test_xray_rejects_oversized_file(client):
    before = len(list(config.UPLOADS_DIR.iterdir()))
    too_big = b"0" * (config.MAX_XRAY_BYTES + 1)
    response = client.post("/predict-xray", files={"xray": ("big.png", too_big)})
    assert response.status_code == 413
    assert len(list(config.UPLOADS_DIR.iterdir())) == before


@needs_tb_model
def test_xray_prediction_and_heatmap(client, grey_image):
    response = client.post("/predict-xray", files={"xray": ("scan.png", grey_image)})
    assert response.status_code == 200
    body = response.json()
    assert 0 <= body["pneumonia_probability"] <= 1
    assert 0 <= body["tuberculosis_probability"] <= 1
    heatmap = client.get(body["heatmap_url"])
    assert heatmap.status_code == 200
    assert heatmap.headers["content-type"] == "image/png"
    pneumonia, tuberculosis = body["findings"]
    assert pneumonia["disease"] == "pneumonia" and tuberculosis["disease"] == "tuberculosis"
    assert pneumonia["probability"] == body["pneumonia_probability"]
    assert pneumonia["status"] == finding_status(pneumonia["probability"])
    assert client.get(tuberculosis["heatmap_url"]).status_code == 200


@pytest.mark.parametrize("probability, expected", [
    (None, "not_assessed"), (0.0, "not_detected"), (0.29, "not_detected"),
    (0.30, "borderline"), (0.59, "borderline"), (0.60, "detected"), (1.0, "detected"),
])
def test_finding_status(probability, expected):
    assert finding_status(probability) == expected


def test_attention_is_measured_where_the_map_is_strong():
    heatmap = np.zeros((90, 100))
    heatmap[70:90, 60:100] = 1.0  # a patch at the bottom right
    attention = measure_attention(heatmap)
    assert (attention["zone"], attention["side"]) == ("lower", "right")
    assert attention["coverage"] == pytest.approx(20 * 40 / (90 * 100))
    assert sum(attention["zones"].values()) == pytest.approx(1)


def test_attention_on_both_sides_of_the_top():
    heatmap = np.zeros((90, 100))
    heatmap[0:20, :] = 1.0
    attention = measure_attention(heatmap)
    assert (attention["zone"], attention["side"]) == ("upper", "both")


def test_empty_attention_map_reports_nothing():
    assert measure_attention(np.zeros((30, 30))) is None


# ---- cough ------------------------------------------------------------------

def test_cough_requires_a_file(client):
    response = client.post("/predict-cough")
    assert response.status_code == 400
    assert response.json() == {"error": "No audio file provided"}


def test_cough_rejects_silence(client, silence):
    response = client.post("/predict-cough", files={"audio": ("quiet.wav", silence)})
    assert response.status_code == 400
    assert "too quiet" in response.json()["error"]


def test_cough_prediction(client, noise_bursts):
    response = client.post("/predict-cough", files={"audio": ("cough.wav", noise_bursts)})
    assert response.status_code == 200
    assert 0 <= response.json()["cough_probability"] <= 1


# ---- symptoms and final result ----------------------------------------------

def test_symptom_score(client):
    healthy = client.post("/submit-symptoms", json={"fever": False}).json()["symptom_score"]
    unwell = client.post("/submit-symptoms", json={
        "patientName": "Test", "fever": True, "weightLoss": True, "coughDuration": ">2 weeks",
    }).json()["symptom_score"]
    assert healthy == 0
    assert unwell > 0.5


@pytest.mark.parametrize("url, message", [
    ("/submit-symptoms", "Symptom data missing"),
    ("/final-result", "Request data missing"),
    ("/hospital-recommendation", "Request data missing"),
])
def test_empty_body_is_rejected(client, url, message):
    response = client.post(url, json={})
    assert response.status_code == 400
    assert response.json() == {"error": message}


def test_final_result_tuberculosis(client):
    body = client.post("/final-result", json={
        "pneumonia_prob": 0.1, "tb_prob": 0.9, "cough_prob": 0.4, "symptom_score": 0.2,
    }).json()
    assert body["diagnosis"] == "Tuberculosis"


def test_missing_tb_is_never_reported_as_normal(client):
    body = client.post("/final-result", json={"pneumonia_prob": 0.1, "tb_prob": None}).json()
    assert body["diagnosis"] == "Inconclusive"
    assert body["TB"]["probability"] is None


def test_null_score_is_rejected_not_treated_as_zero(client):
    response = client.post("/final-result", json={"pneumonia_prob": None, "tb_prob": 0.1})
    assert response.status_code == 400
    assert response.json()["error"] == "Invalid request"


# ---- hospitals ----------------------------------------------------------------

def test_hospital_recommendation(client):
    body = client.post("/hospital-recommendation", json={
        "diagnosis": "Tuberculosis", "confidence": 0.9, "city": "Chennai",
    }).json()
    hospitals = body["recommended_hospitals"]
    assert body["alert"]
    assert hospitals[0]["status"] == "Top Recommended"
    assert all("status" not in hospital for hospital in hospitals[1:])


# ---- chat ---------------------------------------------------------------------

def test_chat_requires_a_message(client):
    assert client.post("/chat", json={"message": ""}).status_code == 400


def test_chat_without_a_key_explains_why(client):
    reply = client.post("/chat", json={"message": "hello"}).json()["reply"]
    assert "GROQ_API_KEY is missing" in reply


def test_chat_never_forwards_patient_identity(client, monkeypatch):
    sent = {}

    def fake_groq(system_prompt, user_message):
        sent["prompt"] = system_prompt
        return "ok"

    monkeypatch.setattr(config, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(chat_service, "ask_groq", fake_groq)
    response = client.post("/chat", json={
        "message": "What does this mean?",
        "diagnostic_data": {"patientName": "Private Person", "age": "41",
                            "finalDecision": "Tuberculosis", "tuberculosisProbability": 88.0},
    })
    assert response.json() == {"reply": "ok"}
    assert "88.0%" in sent["prompt"]
    assert "Private Person" not in sent["prompt"]


def test_chat_prompt_reports_unassessed_tb():
    request = ChatRequest(message="hi", diagnostic_data={"tuberculosisProbability": None})
    assert "NOT ASSESSED" in chat_service.build_system_prompt("en", request.diagnostic_data)
