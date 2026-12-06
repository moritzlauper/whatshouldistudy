#!/bin/sh
# Pulls the image GitHub Actions built from main and restarts the container when it changed.
# Runs from cron every five minutes (deploy/README.md). --force recreates the container anyway,
# for example after a change to deploy/.env.production. A new image that fails the health check
# is rolled back and skipped until a newer one arrives.
set -eu
cd "$(dirname "$0")/.."
# Pull without login: a ghcr.io login of another app on the server expires, and GHCR then
# refuses even this public image.
export DOCKER_CONFIG="$PWD/deploy/.docker"
mkdir -p "$DOCKER_CONFIG"
compose="docker compose -f deploy/compose.yml"
image=ghcr.io/moritzlauper/whatshouldistudy:latest
force=no; [ "${1:-}" = "--force" ] && force=yes
log() { echo "$(date -Is) $*"; }

git pull --quiet --ff-only || log "git pull fehlgeschlagen, deploy/ bleibt auf dem bisherigen Stand"
running=$(docker inspect -f '{{.Image}}' whatshouldistudy-web-1 2>/dev/null || true)
docker pull --quiet "$image" >/dev/null
latest=$(docker image inspect -f '{{.Id}}' "$image")
if [ "$force" = no ] && [ "$latest" = "$(cat deploy/.failed-image 2>/dev/null || true)" ]; then
  exit 0
fi

before=$(docker inspect -f '{{.Id}}' whatshouldistudy-web-1 2>/dev/null || true)
# Quiet unless something fails: this runs every five minutes.
recreate=""; [ "$force" = yes ] && recreate="--force-recreate"
out=$($compose up -d $recreate web 2>&1) || { echo "$out"; exit 1; }
after=$(docker inspect -f '{{.Id}}' whatshouldistudy-web-1)
[ "$before" = "$after" ] && exit 0

short=$(echo "$latest" | cut -d: -f2 | cut -c1-12)
for _ in $(seq 1 20); do
  if curl -fs -o /dev/null -H 'Host: whatshouldistudy.com' http://127.0.0.1:3100/; then
    log "läuft mit Image $short"
    rm -f deploy/.failed-image
    docker image prune -f --filter "label=org.opencontainers.image.source=https://github.com/moritzlauper/whatshouldistudy" >/dev/null
    exit 0
  fi
  sleep 3
done

log "Image $short antwortet nicht, zurück auf das vorherige"
$compose logs --tail=50 web || true
echo "$latest" > deploy/.failed-image
if [ -n "$running" ] && [ "$running" != "$latest" ]; then
  WSIS_IMAGE="$running" $compose up -d web
fi
exit 1
