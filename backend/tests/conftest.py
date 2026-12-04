"""Test setup: temporary storage and no calls to outside services."""
import os
import shutil
import tempfile

# Must be set before the application is imported.
_STORAGE = tempfile.mkdtemp(prefix="airway-test-")
os.environ["STORAGE_DIR"] = _STORAGE
os.environ["GROQ_API_KEY"] = ""

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import pytest  # noqa: E402
import soundfile  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client
    shutil.rmtree(_STORAGE, ignore_errors=True)


@pytest.fixture(scope="session")
def grey_image() -> bytes:
    """A synthetic grey picture that passes the X-ray checks. Not a real X-ray."""
    ramp = np.tile(np.linspace(30, 220, 256), (256, 1))
    noise = np.random.default_rng(0).normal(0, 8, ramp.shape)
    grey = np.clip(ramp + noise, 0, 255).astype(np.uint8)
    return cv2.imencode(".png", grey)[1].tobytes()


@pytest.fixture(scope="session")
def colour_image() -> bytes:
    picture = np.zeros((256, 256, 3), np.uint8)
    picture[:, :128] = (0, 0, 255)
    picture[:, 128:] = (0, 255, 0)
    return cv2.imencode(".png", picture)[1].tobytes()


def _wav(samples: np.ndarray, tmp_path_factory, name: str) -> bytes:
    path = tmp_path_factory.mktemp("audio") / name
    soundfile.write(path, samples, 16000)
    return path.read_bytes()


@pytest.fixture(scope="session")
def noise_bursts(tmp_path_factory) -> bytes:
    """Three short noise bursts: enough to pass the cough checks. Not a real cough."""
    rng = np.random.default_rng(0)
    samples = rng.normal(0, 0.002, 16000 * 4)
    for start in (0.8, 1.8, 2.8):
        begin = int(start * 16000)
        samples[begin:begin + 4000] += rng.normal(0, 0.3, 4000) * np.linspace(1, 0, 4000)
    return _wav(np.clip(samples, -1, 1), tmp_path_factory, "bursts.wav")


@pytest.fixture(scope="session")
def silence(tmp_path_factory) -> bytes:
    return _wav(np.zeros(16000 * 2), tmp_path_factory, "silence.wav")
