#!/bin/sh
# One-time setup on the own server (deploy/README.md). Copy this file and the filled-in env file
# into the home directory first, then run: sh setup.sh
# The server only pulls the image GitHub Actions builds; it never builds itself.
set -eu
DIR="$HOME/whatshouldistudy"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"

for tool in git crontab curl; do
  command -v "$tool" >/dev/null || { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq git cron curl; break; }
done
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | $SUDO sh
  [ -n "$SUDO" ] && $SUDO usermod -aG docker "$USER"
fi

# Only deploy/ is needed on the server.
if [ ! -d "$DIR/.git" ]; then
  git clone --quiet --depth 1 --filter=blob:none --sparse https://github.com/moritzlauper/whatshouldistudy.git "$DIR"
  git -C "$DIR" sparse-checkout set deploy
fi
cd "$DIR"
git pull --quiet --ff-only
# Pull without login, as in update.sh: another app's expired ghcr.io login makes GHCR refuse the image.
export DOCKER_CONFIG="$DIR/deploy/.docker"
mkdir -p "$DOCKER_CONFIG"
# Right after installing, the docker group only applies to new logins.
DOCKER="docker"; docker info >/dev/null 2>&1 || DOCKER="$SUDO env DOCKER_CONFIG=$DOCKER_CONFIG docker"
[ -f "$HOME/.env.production" ] && mv "$HOME/.env.production" deploy/.env.production
if [ ! -s deploy/.env.production ]; then echo "deploy/.env.production fehlt: zuerst vom Mac kopieren."; exit 1; fi
chmod 600 deploy/.env.production
missing=$(grep -E '^(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|SMTP_PASSWORD|WSIS_TOKEN_SECRET)=""' deploy/.env.production | cut -d= -f1 | tr '\n' ' ' || true)
if [ -n "$missing" ]; then echo "In deploy/.env.production fehlen noch: $missing"; exit 1; fi

# Ports 80/443 held by the own Caddy from an earlier run count as free.
proxy=ours
if ! $DOCKER ps --format '{{.Names}}' | grep -q '^whatshouldistudy-caddy-1$' && $SUDO ss -tln | grep -qE ':(80|443)\s'; then
  proxy=existing
  echo "Port 80 oder 443 ist schon belegt, der mitgelieferte Caddy startet deshalb nicht:"
  $SUDO ss -tlnp | grep -E ':(80|443)\s' || true
  rm -f deploy/.env
else
  echo COMPOSE_PROFILES=proxy > deploy/.env
fi

if ! $DOCKER compose -f deploy/compose.yml pull --quiet web; then
  echo "Das Image lässt sich nicht laden. Hat der Workflow wsis-image schon gebaut, und ist das Paket auf GitHub öffentlich?"
  exit 1
fi
$DOCKER compose -f deploy/compose.yml up -d

job="*/5 * * * * $DIR/deploy/update.sh >> $HOME/wsis-deploy.log 2>&1"
(crontab -l 2>/dev/null | grep -v 'whatshouldistudy/deploy/' || true; echo "$job") | crontab -

ok=yes
for host in wasstudieren.ch findemeinstudium.de wasstudieren.at whatshouldistudy.com; do
  status=000
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    status=$(curl -s -o /dev/null -w '%{http_code}' -H "Host: $host" http://127.0.0.1:3100/ || true)
    [ "$status" = 200 ] && break
    sleep 3
  done
  printf '%-22s %s\n' "$host" "$status"
  [ "$status" = 200 ] || ok=no
done

if [ "$ok" = no ]; then
  echo "Die Seite antwortet nicht wie erwartet. Log: $DOCKER compose -f $DIR/deploy/compose.yml logs web"
  exit 1
elif [ "$proxy" = existing ]; then
  echo "Die Seite läuft auf 127.0.0.1:3100. Vor dem DNS-Wechsel gehört deploy/Caddyfile in den bestehenden Proxy."
else
  echo "Fertig. Jetzt kann der DNS auf diesen Server zeigen."
fi
