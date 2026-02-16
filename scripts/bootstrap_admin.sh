#!/usr/bin/env bash
set -euo pipefail

BASE_URL=${BASE_URL:-http://127.0.0.1:8000}
ADMIN_USER=${1:-admin}
ADMIN_PASS=${2:-admin123}

curl -sS -X POST "$BASE_URL/api/bootstrap-admin" \
  -F "username=$ADMIN_USER" \
  -F "password=$ADMIN_PASS"

echo
