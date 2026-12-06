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
# setup.sh passes "sudo docker" while the docker group does not yet apply to the login.
DOCKER=${DOCKER:-docker}
$DOCKER compose -f deploy/compose.yml up -d --build
$DOCKER image prune -f >/dev/null
