#!/bin/sh
# Backend tests, then the frontend type check, lint and production build.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
PY=${PYTHON:-"$ROOT/backend/.venv/bin/python"}
command -v "$PY" >/dev/null 2>&1 || { echo "[test] Run first: npm run setup" >&2; exit 1; }

(cd "$ROOT/backend" && "$PY" -m pytest)
(cd "$ROOT/frontend" && npm run typecheck && npm run lint && npm run build)
