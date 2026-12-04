#!/bin/sh
# One-time setup: Python virtual environment, JavaScript packages and .env files.
# Choose a specific Python with:  PYTHON=/path/to/python3.12 npm run setup
set -e
cd "$(dirname "$0")/.."

find_python() {
  for candidate in "$PYTHON" python3.12 python3.11 \
    /Library/Frameworks/Python.framework/Versions/3.12/bin/python3 python3; do
    [ -n "$candidate" ] || continue
    if "$candidate" -c 'import sys; sys.exit(not (3, 11) <= sys.version_info[:2] <= (3, 12))' >/dev/null 2>&1; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

PY=$(find_python) || { echo "[setup] Python 3.11 or 3.12 is required." >&2; exit 1; }
echo "[setup] Using $PY"

[ -x backend/.venv/bin/python ] || "$PY" -m venv backend/.venv
backend/.venv/bin/python -m pip install --upgrade pip
backend/.venv/bin/python -m pip install -r backend/requirements-dev.txt

[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env

npm install
(cd frontend && npm install)

command -v ffmpeg >/dev/null 2>&1 ||
  echo "[setup] WARNING: ffmpeg not found. Recorded audio needs it (macOS: brew install ffmpeg)."
echo "[setup] Done. Start the app with: npm run dev"
