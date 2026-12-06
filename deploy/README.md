# whatshouldistudy auf dem eigenen Server

Die Seite läuft als Docker-Container mit dem Standalone-Server von Next.js. Caddy davor beantwortet die sieben Domains mit HTTPS und holt die Zertifikate selbst. ISR, Sitemap und Weiterleitungen funktionieren wie auf Vercel, die Seiten werden im Container zwischengespeichert. Die Studiengangsdaten lädt die App zur Laufzeit aus dem Branch `whatshouldistudy-data`, dafür ist kein neuer Build nötig.

| Datei | Zweck |
|---|---|
| `Dockerfile` | Baut das Image. `WSIS_STANDALONE=1` schaltet in `next.config.ts` die Standalone-Ausgabe ein, Vercel baut ohne diesen Schalter. |
| `deploy/compose.yml` | Container `web` auf `127.0.0.1:3100`, optional Caddy mit dem Profil `proxy`. |
| `deploy/Caddyfile` | Domains, www-Weiterleitungen und die zwei Sprachweiterleitungen aus der früheren Vercel-Firewall. |
| `deploy/deploy.sh` | Holt `main` und baut neu, wenn sich etwas geändert hat. Läuft per Cron. |
| `deploy/.env.production` | Umgebungsvariablen, nicht im Repo. Dient beim Build für die `NEXT_PUBLIC_*`-Werte und zur Laufzeit für alles andere. |

## Einmalige Einrichtung

1. Auf dem Server prüfen, ob Docker läuft und ob Port 80 oder 443 schon belegt ist (zum Beispiel durch formsly):

   ```sh
   docker --version; docker compose version; free -h; sudo ss -tlnp | grep -E ':(80|443|3100) '
   ```

   Fehlt Docker, installiert es `curl -fsSL https://get.docker.com | sudo sh` (danach `sudo usermod -aG docker $USER` und neu einloggen). Der Build braucht kurzzeitig rund 2 GB Arbeitsspeicher, der laufende Container rund 100 MB.

2. Repo klonen:

   ```sh
   git clone https://github.com/moritzlauper/whatshouldistudy.git ~/whatshouldistudy
   ```

3. Auf dem Mac in `deploy/.env.production` die vier leeren Werte eintragen und die Datei auf den Server kopieren:

   | Variable | Woher |
   |---|---|
   | `STRIPE_SECRET_KEY` | Stripe, Developers → API keys, der Live-Schlüssel |
   | `STRIPE_WEBHOOK_SECRET` | Stripe, Developers → Webhooks → Endpoint `whatshouldistudy.com/api/stripe/webhook` → Signing secret |
   | `SMTP_PASSWORD` | Passwort des Infomaniak-Postfachs aus `SMTP_USER` |
   | `WSIS_TOKEN_SECRET` | Derselbe Wert wie auf Vercel. Ein anderer Wert macht die Freischaltungen aller bisherigen Käufer ungültig. |

   ```sh
   scp ~/codespace/whatshouldistudy/deploy/.env.production SERVER:whatshouldistudy/deploy/.env.production
   ssh SERVER chmod 600 whatshouldistudy/deploy/.env.production
   ```

4. Proxy wählen. Sind 80 und 443 frei, übernimmt der mitgelieferte Caddy:

   ```sh
   echo COMPOSE_PROFILES=proxy > ~/whatshouldistudy/deploy/.env
   ```

   Läuft schon ein Caddy auf dem Server, kommt der Inhalt von `deploy/Caddyfile` in dessen Konfiguration; er leitet dann auf `127.0.0.1:3100` weiter. Bei nginx braucht es pro Domain einen `proxy_pass http://127.0.0.1:3100` mit `proxy_set_header Host $host`.

5. Bauen und starten, dann lokal auf dem Server prüfen:

   ```sh
   ~/whatshouldistudy/deploy/deploy.sh --force
   curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: wasstudieren.ch' http://127.0.0.1:3100/
   ```

6. Automatische Updates bei jedem Push auf `main` (`crontab -e`):

   ```
   */10 * * * * $HOME/whatshouldistudy/deploy/deploy.sh >> $HOME/wsis-deploy.log 2>&1
   ```

## DNS umstellen

Beim Registrar für alle sieben Domains den Eintrag `@` und `www` als A-Record auf `194.182.188.91` setzen und die Vercel-Einträge (A `76.76.21.21`, CNAME `cname.vercel-dns.com`, allfällige AAAA) entfernen. Domains: whatshouldistudy.com, whatshouldistudy.ch, whatshouldistudy.de, whatshouldistudy.at, wasstudieren.ch, wasstudieren.at, findemeinstudium.de.

Sobald eine Domain auf den Server zeigt, holt Caddy das Zertifikat. Bis der DNS überall umgestellt ist, beantwortet Vercel die übrigen Anfragen, die Seite fällt also nicht aus. Danach kurz einen Testkauf mit dem Stripe-Webhook prüfen.

## Danach auf Vercel

Das Vercel-Projekt bleibt bestehen, weil die Nutzungsstatistik in der dort verbundenen Upstash-Datenbank liegt (`USAGE_KV_*`). Neue Deployments schaltet `git.deploymentEnabled.main: false` in `vercel.json` ab.

Was auf dem eigenen Server fehlt: die Bot-Abwehr von Vercel (KI-Bots, Challenge für Vietnam und Indonesien) und Vercel Analytics. GA4 läuft weiter.
