"""Collects every route into one router."""
from fastapi import APIRouter

from app.api.routes import chat, cough, health, hospitals, metrics, results, symptoms, xray

api_router = APIRouter()
for module in (health, metrics, xray, cough, symptoms, results, chat, hospitals):
    api_router.include_router(module.router)
