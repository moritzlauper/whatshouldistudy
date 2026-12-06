#!/bin/sh
# Fetches main and rebuilds the container when something changed; --force rebuilds anyway.
# Runs from cron every ten minutes (deploy/README.md).
set -eu
cd "$(dirname "$0")/.."
git fetch --quiet origin main
if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && [ "${1:-}" != "--force" ]; then
  exit 0
fi
git merge --ff-only --quiet origin/main
echo "$(date -Is) deploy $(git rev-parse --short HEAD)"
docker compose -f deploy/compose.yml up -d --build
docker image prune -f >/dev/null
