"""Chat assistant backed by Groq's OpenAI-compatible API.

Only the typed question and the screening scores are sent to Groq.
"""
import logging
import re
import time

import requests

from app.core import config
from app.schemas.requests import DiagnosticData

logger = logging.getLogger(__name__)

LANGUAGE_NAMES = {
    "hi": "Hindi", "ta": "Tamil", "te": "Telugu",
    "kn": "Kannada", "ml": "Malayalam", "es": "Spanish",
}
# Correct disease words: the model can otherwise mistranslate them
TB_WORDS = {
    "hi": "तपेदिक", "ta": "காசநோய்", "te": "క్షయవ్యాధి",
    "kn": "ಕ್ಷಯರೋಗ", "ml": "ക്ഷയരോഗം",
}
_RETRY_DELAY_SECONDS = 6


def _percent(value: float | None) -> str:
    return f"{value:.1f}%" if value is not None else "not provided"


def build_system_prompt(language: str, data: DiagnosticData | None) -> str:
    language_name = LANGUAGE_NAMES.get(language, "English")
    if language in TB_WORDS:
        language_name += f" (always write tuberculosis as '{TB_WORDS[language]} (TB)')"

    if data is None or not data.model_fields_set:
        return f"""You are a concise health assistant inside a respiratory screening app.
Rules:
- Reply in at most 4 sentences, in plain text without markdown.
- Reply only in {language_name}.
- Never diagnose and never prescribe doses. Suggest seeing a doctor. This is a screening tool only."""

    risk_level = (data.riskLevel or "unknown").upper()
    tb_probability = data.tuberculosisProbability
    tb_text = _percent(tb_probability) if tb_probability is not None else "NOT ASSESSED (no TB model)"
    urgency = ("Tell the user to consult a doctor immediately."
               if risk_level == "HIGH" or (tb_probability or 0) >= 60
               else "Tell the user to see a doctor if symptoms continue or worsen.")

    return f"""You are a health assistant inside a respiratory screening app.

SCREENING RESULTS (use exactly these values and invent no others):
- Result: {data.finalDecision or "not provided"}
- Risk level: {risk_level}
- Fused risk score: {_percent(data.finalRisk)}
- Pneumonia probability (X-ray): {_percent(data.pneumoniaProbability)}
- Tuberculosis probability (X-ray): {tb_text}
- Cough abnormality: {_percent(data.coughScore)}
- Symptom load: {_percent(data.symptomScore)}

RULES:
- Answer the user's question first, using the results above.
- Then give short practical next steps. {urgency}
- These are AI screening scores, not a diagnosis. Never prescribe medicines or doses.
- Reply only in {language_name}, in simple calm words, plain text without markdown or tables, under 150 words."""


def ask_groq(system_prompt: str, user_message: str) -> str:
    """Send one question to Groq and return the reply text."""
    payload = {
        "model": config.GROQ_MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        "temperature": 0.3,
        "max_completion_tokens": 2000,
    }
    if "gpt-oss" in config.GROQ_MODEL:
        payload["reasoning_effort"] = "low"
    response = requests.post(
        config.GROQ_URL,
        json=payload,
        timeout=45,
        headers={"Authorization": f"Bearer {config.GROQ_API_KEY}"},
    )
    response.raise_for_status()
    reply = response.json()["choices"][0]["message"].get("content") or ""
    reply = re.sub(r"<think>.*?</think>", "", reply, flags=re.S).replace("**", "").strip()
    if not reply:
        raise ValueError("Groq returned an empty reply")
    return reply


def _ask_with_retry(system_prompt: str, user_message: str) -> str:
    """Retry once when Groq reports a rate limit."""
    try:
        return ask_groq(system_prompt, user_message)
    except requests.HTTPError as exc:
        if exc.response.status_code != 429:
            raise
        logger.warning("Groq rate limit - retrying in %ss", _RETRY_DELAY_SECONDS)
        time.sleep(_RETRY_DELAY_SECONDS)
        return ask_groq(system_prompt, user_message)


def reply_to(message: str, language: str, data: DiagnosticData | None) -> str:
    """Answer a chat message. Failures become a readable reply, never an error."""
    if not config.GROQ_API_KEY:
        return "⚠️ AI assistant unavailable: GROQ_API_KEY is missing from the .env file."
    try:
        return _ask_with_retry(build_system_prompt(language, data), message)
    except Exception as exc:
        logger.error("Chat request failed: %s", exc)
        status = getattr(getattr(exc, "response", None), "status_code", None)
        reason = {
            401: "the Groq API key in the .env file is not valid",
            429: "the Groq usage limit is reached, please try again in a minute",
        }.get(status, "the Groq service could not be reached")
        return f"⚠️ AI assistant unavailable: {reason}. Your screening results are not affected."
