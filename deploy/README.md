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

`deploy/setup.sh` erledigt die Einrichtung auf einem Ubuntu- oder Debian-Server: Es installiert bei Bedarf git, cron und Docker, klont das Repo nach `~/whatshouldistudy`, übernimmt die Env-Datei, startet den Container und trägt den Cron für automatische Updates ein. Sind Port 80 und 443 frei, startet es auch Caddy. Sind sie belegt (zum Beispiel durch formsly), zeigt es den Prozess an; dann gehört der Inhalt von `deploy/Caddyfile` in den bestehenden Proxy mit Ziel `127.0.0.1:3100`. Der Build braucht kurzzeitig rund 2 GB Arbeitsspeicher, der laufende Container rund 100 MB.

1. Auf dem Mac in `deploy/.env.production` die vier leeren Werte eintragen:

   | Variable | Woher |
   |---|---|
   | `STRIPE_SECRET_KEY` | Stripe, Developers → API keys, der Live-Schlüssel |
   | `STRIPE_WEBHOOK_SECRET` | Stripe, Developers → Webhooks → Endpoint `whatshouldistudy.com/api/stripe/webhook` → Signing secret |
   | `SMTP_PASSWORD` | Passwort des Infomaniak-Postfachs aus `SMTP_USER` |
   | `WSIS_TOKEN_SECRET` | Derselbe Wert wie auf Vercel. Ein anderer Wert macht die Freischaltungen aller bisherigen Käufer ungültig. |

2. Env-Datei und Skript ins Home-Verzeichnis des Servers kopieren:

   ```sh
   scp ~/codespace/whatshouldistudy/deploy/.env.production ~/codespace/whatshouldistudy/deploy/setup.sh SERVER:
   ```

3. Auf dem Server:

   ```sh
   sh setup.sh
   ```

   Am Schluss gibt das Skript für vier Domains den HTTP-Status aus. Steht dort 200, kann der DNS umgestellt werden. Spätere Pushes auf `main` baut `deploy/deploy.sh` alle zehn Minuten nach, `deploy/deploy.sh --force` baut sofort neu (zum Beispiel nach einer Änderung an der Env-Datei).

## DNS umstellen

Beim Registrar für alle sieben Domains den Eintrag `@` und `www` als A-Record auf `194.182.188.91` setzen und die Vercel-Einträge entfernen (heute A `216.198.79.1` und `64.29.17.1`, früher auch `76.76.21.21` oder CNAME `cname.vercel-dns.com`, allfällige AAAA). Alle sieben liegen bei METANET: whatshouldistudy.com, whatshouldistudy.ch, whatshouldistudy.de, whatshouldistudy.at, wasstudieren.ch, wasstudieren.at, findemeinstudium.de.

Sobald eine Domain auf den Server zeigt, holt Caddy das Zertifikat. Bis der DNS überall umgestellt ist, beantwortet Vercel die übrigen Anfragen, die Seite fällt also nicht aus. Danach kurz einen Testkauf mit dem Stripe-Webhook prüfen.

## Danach auf Vercel

Das Vercel-Projekt bleibt bestehen, weil die Nutzungsstatistik in der dort verbundenen Upstash-Datenbank liegt (`USAGE_KV_*`). Neue Deployments schaltet `git.deploymentEnabled.main: false` in `vercel.json` ab.

Was auf dem eigenen Server fehlt: die Bot-Abwehr von Vercel (KI-Bots, Challenge für Vietnam und Indonesien) und Vercel Analytics. GA4 läuft weiter.
