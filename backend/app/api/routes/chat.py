from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.schemas.requests import ChatRequest
from app.schemas.responses import ChatResponse
from app.services.chat_service import reply_to

router = APIRouter(tags=["assistant"])


@router.post("/chat", response_model=ChatResponse, responses={400: {"model": ChatResponse}})
def chat(payload: ChatRequest | None = None):
    """Ask the health assistant about the screening result."""
    if payload is None or not payload.message:
        return JSONResponse({"reply": "I'm sorry, I didn't receive a message."}, status_code=400)
    return {"reply": reply_to(payload.message, payload.language, payload.diagnostic_data)}
