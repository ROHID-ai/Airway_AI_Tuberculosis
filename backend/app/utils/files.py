"""Saving uploaded files."""
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core import config
from app.core.errors import APIError

_CHUNK = 1024 * 1024


def save_upload(upload: UploadFile, prefix: str, suffix: str, max_bytes: int) -> Path:
    """Store an upload under a random name and return its path.

    The client's file name is never used on disk.
    """
    path = config.UPLOADS_DIR / f"{prefix}_{uuid.uuid4()}{suffix}"
    written = 0
    with path.open("wb") as target:
        while chunk := upload.file.read(_CHUNK):
            written += len(chunk)
            if written > max_bytes:
                break
            target.write(chunk)
    if written > max_bytes:
        path.unlink(missing_ok=True)
        raise APIError(413, f"File is too large (maximum {max_bytes // (1024 * 1024)} MB).")
    return path
