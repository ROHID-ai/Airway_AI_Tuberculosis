#!/bin/sh
# Start the FastAPI backend: backend/.venv if present, otherwise any Python that
# already has the packages. Override with:  PYTHON=/path/to/python npm run dev
ROOT=$(cd "$(dirname "$0")/.." && pwd) || exit 1
CHECK='import importlib.util as u, sys; sys.exit(not all(u.find_spec(m) for m in ("fastapi","uvicorn","multipart","tensorflow","cv2","librosa","joblib","sklearn","dotenv","requests")))'

for PY in "$PYTHON" "$ROOT/backend/.venv/bin/python" python3 \
  /Library/Frameworks/Python.framework/Versions/3.12/bin/python3 /opt/anaconda3/bin/python3; do
  [ -n "$PY" ] || continue
  if "$PY" -c "$CHECK" >/dev/null 2>&1; then
    echo "[backend] Using $PY"
    cd "$ROOT/backend" || exit 1
    exec "$PY" -m app
  fi
done

echo "[backend] No Python with the required packages was found. Run: npm run setup" >&2
exit 1
