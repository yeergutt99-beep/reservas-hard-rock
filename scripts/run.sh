#!/usr/bin/env bash
set -euo pipefail

HOST=${HOST:-127.0.0.1}
PORT=${PORT:-8000}

if [ ! -d .venv ]; then
  echo "No existe .venv. Ejecuta primero: ./scripts/setup.sh"
  exit 1
fi

# shellcheck disable=SC1091
source .venv/bin/activate
exec uvicorn app.main:app --reload --host "$HOST" --port "$PORT"
