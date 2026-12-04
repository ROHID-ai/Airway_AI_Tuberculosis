#!/bin/sh
# One server: build the frontend, then let FastAPI deliver both the app and the API.
ROOT=$(cd "$(dirname "$0")/.." && pwd) || exit 1

# "/" makes the app call the API on the same address it was loaded from
VITE_API_BASE_URL=/ npm --prefix "$ROOT/frontend" run build || exit 1

export SERVE_FRONTEND=1
echo "[app] Open http://127.0.0.1:${API_PORT:-5001} when the server says it is running"
exec sh "$ROOT/scripts/start-backend.sh"
