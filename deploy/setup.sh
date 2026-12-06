#!/bin/sh
# One-time setup on the own server (deploy/README.md). Copy this file and the filled-in env file
# into the home directory first, then run: sh setup.sh
set -eu
DIR="$HOME/whatshouldistudy"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"

for tool in git crontab; do
  command -v "$tool" >/dev/null || { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq git cron; break; }
done
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | $SUDO sh
  [ -n "$SUDO" ] && $SUDO usermod -aG docker "$USER"
fi
# Right after installing, the docker group only applies to new logins.
DOCKER="docker"; docker info >/dev/null 2>&1 || DOCKER="$SUDO docker"

[ -d "$DIR/.git" ] || git clone --quiet https://github.com/moritzlauper/whatshouldistudy.git "$DIR"
cd "$DIR"
git pull --quiet --ff-only
[ -f "$HOME/.env.production" ] && mv "$HOME/.env.production" deploy/.env.production
if [ ! -s deploy/.env.production ]; then echo "deploy/.env.production fehlt: zuerst vom Mac kopieren."; exit 1; fi
chmod 600 deploy/.env.production
missing=$(grep -E '^(STRIPE_SECRET_KEY|STRIPE_WEBHOOK_SECRET|SMTP_PASSWORD|WSIS_TOKEN_SECRET)=""' deploy/.env.production | cut -d= -f1 | tr '\n' ' ')
if [ -n "$missing" ]; then echo "In deploy/.env.production fehlen noch: $missing"; exit 1; fi

# Ports 80/443 held by the own Caddy from an earlier run count as free.
proxy=ours
if ! $DOCKER ps --format '{{.Names}}' | grep -q '^deploy-caddy-1$' && $SUDO ss -tln | grep -qE ':(80|443)\s'; then
  proxy=existing
  echo "Port 80 oder 443 ist schon belegt, der mitgelieferte Caddy startet deshalb nicht:"
  $SUDO ss -tlnp | grep -E ':(80|443)\s' || true
  rm -f deploy/.env
else
  echo COMPOSE_PROFILES=proxy > deploy/.env
fi

$DOCKER compose -f deploy/compose.yml up -d --build

job="*/10 * * * * $DIR/deploy/deploy.sh >> $HOME/wsis-deploy.log 2>&1"
(crontab -l 2>/dev/null | grep -v 'whatshouldistudy/deploy/deploy.sh' || true; echo "$job") | crontab -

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
