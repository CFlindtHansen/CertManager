#!/usr/bin/env bash
set -euo pipefail

# Match remote exactly. "git pull" fails if the server working tree was
# modified (e.g. hotfixes) — common in CI/CD SSH deploys.
DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"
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

git fetch origin
git checkout "$DEPLOY_BRANCH"
git reset --hard "origin/$DEPLOY_BRANCH"

echo "Deploying $(git rev-parse --short HEAD) from origin/$DEPLOY_BRANCH"

op run --env-file="$ENV_TPL" -- docker compose up -d --build

docker image prune -f
docker compose ps

wait_for() {
  local url="$1"
  local attempts="${2:-30}"
  local i
  for ((i = 1; i <= attempts; i++)); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "ERROR: timed out waiting for $url" >&2
  docker compose logs --tail 50
  return 1
}

wait_for "http://127.0.0.1:5006/"

echo "Deploy OK"
