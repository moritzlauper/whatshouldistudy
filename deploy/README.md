# whatshouldistudy auf dem eigenen Server

Die Seite läuft als Docker-Container mit dem Standalone-Server von Next.js. GitHub Actions baut bei jedem Push auf `main` das Image und legt es in der GitHub Container Registry ab (`ghcr.io/moritzlauper/whatshouldistudy`). Der Server baut nie selbst, weil er Arbeitsspeicher und CPU mit formsly und Supabase teilt. `deploy/update.sh` holt per Cron alle fünf Minuten das neueste Image und startet den Container neu, wenn es sich geändert hat. ISR, Sitemap und Weiterleitungen funktionieren wie auf Vercel, die Seiten werden im Container zwischengespeichert. Die Studiengangsdaten lädt die App zur Laufzeit aus dem Branch `whatshouldistudy-data`, dafür ist kein neuer Build nötig.

| Datei | Zweck |
|---|---|
| `Dockerfile` | Baut das Image. `WSIS_STANDALONE=1` schaltet in `next.config.ts` die Standalone-Ausgabe ein, Vercel baut ohne diesen Schalter. |
| `.github/workflows/wsis-image.yml` | Baut das Image für linux/amd64 und schiebt es mit den Tags `latest` und Commit-SHA nach GHCR. |
| `deploy/compose.yml` | Container `web` auf `127.0.0.1:3100` mit 768 MB Speichergrenze, optional Caddy mit dem Profil `proxy`. |
| `deploy/update.sh` | Holt das Image und startet den Container neu, wenn es neu ist. Antwortet der neue Container nicht, läuft wieder das vorherige Image, und das fehlerhafte wird übersprungen. |
| `deploy/setup.sh` | Einmalige Einrichtung auf dem Server. |
| `deploy/Caddyfile` | Domains, www-Weiterleitungen und die zwei Sprachweiterleitungen aus der früheren Vercel-Firewall. |
| `deploy/.env.production` | Umgebungsvariablen zur Laufzeit. Liegt nur auf dem Server, nicht im Repo. |
| `deploy/.env.build` | Umgebungsvariablen für den Build. Liegt als Secret `WSIS_BUILD_ENV` in GitHub, nicht im Repo. |

## Geheimnisse

Der Build braucht die öffentlichen `NEXT_PUBLIC_*`-Werte, die Host-Listen, `WSIS_DATA_URL` und Lesezugriff auf die Fakten in Upstash, weil die Fächerseiten beim Build vorgerendert werden. Für Upstash steht in `deploy/.env.build` nur der Read-only-Token (`FACTS_REDIS_REST_TOKEN`). Stripe, SMTP, das Token-Secret und der Schreibzugriff auf Upstash liegen ausschliesslich in `deploy/.env.production` auf dem Server.

`deploy/.env.build` entsteht aus `deploy/.env.production` und wird danach als Secret gesetzt:

```sh
cd ~/codespace/whatshouldistudy
(umask 077; awk '
  { k = substr($0, 1, index($0, "=") - 1); v = substr($0, index($0, "=") + 1) }
  k ~ /^NEXT_PUBLIC_/ || k == "WSIS_AT_HOSTS" || k == "WSIS_DE_HOSTS" || k == "WSIS_DATA_URL" { print }
  k == "USAGE_KV_REST_API_URL" { print "FACTS_REDIS_REST_URL=" v }
  k == "USAGE_KV_REST_API_READ_ONLY_TOKEN" { print "FACTS_REDIS_REST_TOKEN=" v }
' deploy/.env.production > deploy/.env.build)
gh secret set WSIS_BUILD_ENV -R moritzlauper/whatshouldistudy < deploy/.env.build
```

Eine geänderte `NEXT_PUBLIC_*`-Variable braucht also ein neues Secret und einen neuen Build (`gh workflow run wsis-image.yml`). Eine geänderte Laufzeitvariable gehört in `deploy/.env.production` auf dem Server, danach `~/whatshouldistudy/deploy/update.sh --force`.

## Einmalige Einrichtung

1. Auf dem Mac in `deploy/.env.production` die vier Werte eintragen, die Vercel nicht herausgibt:

   | Variable | Woher |
   |---|---|
   | `STRIPE_SECRET_KEY` | Stripe, Developers → API keys, der Live-Schlüssel |
   | `STRIPE_WEBHOOK_SECRET` | Stripe, Workbench → Webhooks → `whatshouldistudy-report-email` → Signing secret |
   | `SMTP_PASSWORD` | Gerätepasswort des Infomaniak-Postfachs aus `SMTP_USER` |
   | `WSIS_TOKEN_SECRET` | Derselbe Wert wie auf Vercel. Ein anderer Wert macht die Freischaltungen aller bisherigen Käufer ungültig. |

2. Das Build-Secret setzen (siehe oben) und den Workflow einmal laufen lassen: `gh workflow run wsis-image.yml -R moritzlauper/whatshouldistudy`. Nach dem ersten Lauf auf GitHub unter Packages → whatshouldistudy → Package settings die Sichtbarkeit auf öffentlich stellen, dann lädt der Server das Image ohne Anmeldung. Das Image enthält keine Geheimnisse, der Quellcode ist ohnehin öffentlich.

3. Env-Datei und Skript ins Home-Verzeichnis des Servers kopieren:

   ```sh
   scp -i ~/.ssh/id_ed25519_yk ~/codespace/whatshouldistudy/deploy/.env.production ~/codespace/whatshouldistudy/deploy/setup.sh ubuntu@194.182.188.91:
   ```

4. Auf dem Server `sh setup.sh` ausführen. Das Skript installiert bei Bedarf git, cron und Docker, holt nur den Ordner `deploy/` aus dem Repo nach `~/whatshouldistudy`, übernimmt die Env-Datei, startet den Container und trägt den Cron für `update.sh` ein. Am Schluss gibt es für vier Domains den HTTP-Status aus. Das Log der Updates steht in `~/wsis-deploy.log`.

Sind Port 80 und 443 frei, startet `setup.sh` auch den mitgelieferten Caddy. Auf dem Exoscale-Server sind sie durch den Caddy von formsly belegt, dann gilt der nächste Abschnitt.

## Proxy auf dem Exoscale-Server

Dort beantwortet Caddy als Systemdienst formsly und vaultdrop. whatshouldistudy kommt als eigene Datei dazu:

```sh
sudo cp ~/whatshouldistudy/deploy/Caddyfile /etc/caddy/whatshouldistudy.caddy
echo 'import /etc/caddy/whatshouldistudy.caddy' | sudo tee -a /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && sudo systemctl reload caddy
```

Das erst unmittelbar vor dem DNS-Wechsel tun. Caddy versucht sofort, Zertifikate zu holen, und wartet nach Fehlversuchen bis zu einigen Stunden bis zum nächsten Versuch. Eine spätere Änderung an `deploy/Caddyfile` muss auf dieselbe Weise nach `/etc/caddy/` kopiert werden.

## DNS umstellen

Beim Registrar für alle sieben Domains den Eintrag `@` und `www` als A-Record auf `194.182.188.91` setzen und die Vercel-Einträge entfernen (heute A `216.198.79.1` und `64.29.17.1`, früher auch `76.76.21.21` oder CNAME `cname.vercel-dns.com`, allfällige AAAA). Alle sieben liegen bei METANET: whatshouldistudy.com, whatshouldistudy.ch, whatshouldistudy.de, whatshouldistudy.at, wasstudieren.ch, wasstudieren.at, findemeinstudium.de.

Sobald eine Domain auf den Server zeigt, holt Caddy das Zertifikat. Bis der DNS überall umgestellt ist, beantwortet Vercel die übrigen Anfragen, die Seite fällt also nicht aus. Danach kurz einen Testkauf mit dem Stripe-Webhook prüfen.

## Danach auf Vercel

Das Vercel-Projekt bleibt bestehen, weil die Nutzungsstatistik in der dort verbundenen Upstash-Datenbank liegt (`USAGE_KV_*`). Neue Deployments schaltet `git.deploymentEnabled.main: false` in `vercel.json` ab.

Was auf dem eigenen Server fehlt: die Bot-Abwehr von Vercel (KI-Bots, Challenge für Vietnam und Indonesien) und Vercel Analytics. GA4 läuft weiter.
