#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OP_TOKEN_FILE="${OP_SERVICE_ACCOUNT_TOKEN_FILE:-/etc/1password/service-account-token}"
ENV_TPL="$APP_DIR/.env.tpl"

cd "$APP_DIR"

if [[ ! -f "$ENV_TPL" ]]; then
  echo "ERROR: missing $ENV_TPL — add it before deploying." >&2
  exit 1
fi

if ! command -v op >/dev/null 2>&1; then
  echo "ERROR: 1Password CLI (op) is not installed." >&2
  exit 1
fi

if [[ ! -f "$OP_TOKEN_FILE" ]]; then
  echo "ERROR: missing $OP_TOKEN_FILE — configure the service account token." >&2
  exit 1
fi

export OP_SERVICE_ACCOUNT_TOKEN="$(cat "$OP_TOKEN_FILE")"

echo "Deploying CertManager from $APP_DIR"

op run --env-file="$ENV_TPL" -- docker compose up -d --build

docker image prune -f
docker compose ps
