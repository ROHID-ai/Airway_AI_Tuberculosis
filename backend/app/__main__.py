"""Run the API server:  python -m app  (from the backend/ folder)."""
import uvicorn

from app.core import config


def main() -> None:
    uvicorn.run(
        "app.main:app",
        host=config.API_HOST,
        port=config.API_PORT,
        reload=config.API_RELOAD,
    )


if __name__ == "__main__":
    main()
