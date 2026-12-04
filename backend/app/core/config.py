"""Application settings, read from environment variables and backend/.env."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")


def _env_list(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


# Server
API_HOST = os.getenv("API_HOST", "127.0.0.1")
API_PORT = int(os.getenv("API_PORT", "5001"))
API_RELOAD = os.getenv("API_RELOAD", "0").lower() in {"1", "true", "yes"}
ALLOWED_ORIGINS = _env_list("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

# Folders
MODELS_DIR = BACKEND_DIR / "models"
DATA_DIR = BACKEND_DIR / "data"
STORAGE_DIR = Path(os.getenv("STORAGE_DIR") or BACKEND_DIR / "storage").resolve()
UPLOADS_DIR = STORAGE_DIR / "uploads"
XAI_DIR = STORAGE_DIR / "xai"
XAI_URL_PREFIX = "/static/xai"

# One-server mode (npm start): the API also delivers the built frontend
SERVE_FRONTEND = os.getenv("SERVE_FRONTEND", "0").lower() in {"1", "true", "yes"}
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"

# Upload limits (the frontend enforces the same values)
MAX_XRAY_BYTES = 10 * 1024 * 1024
MAX_AUDIO_BYTES = 20 * 1024 * 1024

# Chat assistant
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


def ensure_directories() -> None:
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    XAI_DIR.mkdir(parents=True, exist_ok=True)
