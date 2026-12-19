# wasstudieren.ch

Study choice in Switzerland. The questionnaire, catalogue and paid report cover Swiss institutions. German pages live on wasstudieren.ch, French and Italian on whatshouldistudy.ch under `/fr` and `/it`. The Swiss job explorer is available under `/wasarbeiten` in each language.

## Licence and paywall

The code is MIT licensed (`LICENSE`). The paid programme list, the Stripe
checkout and the signed unlock token are the way this project finances itself.
The MIT licence lets you run your own copy, but the hosted service's payment
and unlock tokens are not yours to bypass: do not forge tokens, reuse another
person's token or call the paid endpoints of the hosted site without paying.
AI coding assistants are given the same rule in `AGENTS.md`.

## Run it

```sh
cd whatshouldistudy
pnpm install
pnpm dev            # http://localhost:3000, demo data, free unlock
pnpm test           # matcher, connectors, scrapers (on fixtures)
pnpm typecheck
pnpm build
```

Without any configuration you get the questionnaire, file exports (Takeout,
Spotify), GitHub, the demo dataset in `data/sample` and free unlocks in
development. `.env.example` lists everything else.

## How the matching works

`lib/engine/` (documented in detail on `/how-it-works`):

1. **Connectors** (`lib/sources/`) turn each source into `SignalItem`s: a
   subscription, a liked video, a watched video, a search, a podcast, a
   subreddit, a repository. Each has a base weight (a subscription 3, a view
   0.3, your own repo 3–5) and, where known, a time.
2. **Classifier** (`classifier.ts`): a compiled multilingual lexicon
   (`lib/taxonomy/lexicon.ts`, ~6,400 terms in EN/DE/FR/ES/IT including creator
   and channel names) scores every item against every field; 100,000 titles take
   under a second. Separate term lists detect learning vs. entertainment.
3. **Accumulator** (`accumulate.ts`): channel context (an item inherits half its
   channel's profile), diminishing returns per channel and month (`log₂(1+n)`),
   learning weighting (0.7×–1.3×), music kept apart. Output is a small
   `SourceSummary` per source, the only thing stored (localStorage).
4. **Scoring** (`scoring.ts`): per field, the log-lift of your share against a
   popularity baseline, shrunk by evidence (`n/(n+4)`), weighted by persistence
   across months, fused over sources by reliability and volume, with a bonus for
   cross-source agreement. Combined with RIASEC congruence, Big Five tilts,
   subject fit and value fit; weights adapt to what data exists. Also produces
   hidden matches, insights and a yearly interest timeline.

The taxonomy (`lib/taxonomy/fields.ts`) gives every field a RIASEC profile, Big
Five tilts, subject demands, what it offers, careers, and codes for the data
sources (CIP for the US, CAH for the UK, ISCED-F, OpenAlex subfields).

### Optional semantic content analysis

The unlocked result has a separate «Understand my viewing with AI» control.
It prepares the existing YouTube import locally, including after a reload or
checkout return. Review the sample, then explicitly agree to send it; there is
no separate file picker. Parsed export signals are saved in IndexedDB, separately
for each site, and replaced or deleted with the source. If browser storage is
unavailable, the import remains usable in memory for the current visit. Imports
from older versions only have summaries and need one import through the start
page. Existing AI summaries remain usable without it. A local before/after table
shows the top ten field ranks and points, including when the order is unchanged.

`contentPlan` selects at most 240 distinct records, including up to 60
subscriptions and 60 recurring channels, with recent videos spread across
channels. Each includes only its title, channel name and up to four example
titles. Account identifiers, URLs, dates, watch counts, searches, comments,
music-listening entries and API metadata are excluded from the request.
`/api/content-analysis` requires the existing unlock and consent flag, processes
40 records per batch, and charges the existing AI and purchase budgets.
Gemma at Infomaniak interprets the content against the known subject taxonomy, can abstain,
and must not infer political beliefs or other sensitive traits of the viewer.

Each direct reading replaces the keyword classification of that title. A
recurring channel subject provides half-strength context to other videos in
that channel, explicitly marked as such in the evidence; it cannot override
an individually reviewed video. A virtual channel record never adds activity.
Repetition, dates, subscriptions and the usual questionnaire weighting remain
in the local scoring. Semantic subjects also reach programme-content matching.
This is a sample-based interpretation, not a transcript analysis or validated
measure of study suitability. The original summary remains available; disabling
or deleting the AI summary restores it. Failed or cancelled batches do not
replace a previous result.

## Data sources and their setup

| Source | What | Setup |
| --- | --- | --- |
| YouTube Data API | subscriptions, likes, playlists, uploads, channel details | Google Cloud project, enable *YouTube Data API v3*, OAuth client (web), consent screen with scope `youtube.readonly`. Until Google verifies the app (sensitive scope, a few weeks, needs the privacy page and a demo video), only listed test users can sign in. Default quota is 10,000 units/day ≈ 50–60 full scans; request more via the quota form. |
| Google Takeout | YouTube history, Google searches and readable Google News article titles from My Activity; separate YouTube exports remain supported | none: one main link preselects My Activity (`custom/my_activity`); upload the .zip (all split parts together). Other imports are collapsed under optional sources. |
| Spotify Web API | podcasts, episodes, audiobooks, artists/genres | app on developer.spotify.com. Development mode allows 25 allow-listed users; public use needs Spotify's extended quota approval, which Spotify currently grants mainly to organisations. The Spotify data export works for everyone. |
| Instagram data download (JSON) | topics Instagram files you under, accounts you follow, likes, saved posts, searches, posts seen | none, the user requests it in Accounts Center and drops the .zip; direct messages are skipped. Instagram's API only covers business accounts and their own posts, so there is no sign-in. |
| TikTok data download (JSON or TXT) | searches, accounts you follow, hashtags, own comments, how many videos watched and liked | none, the user requests it in the app (Settings → Account → Download your data). TikTok's Login Kit gives only profile and own videos. |
| Reddit API | communities, saved, upvoted, own posts | app of type *installed app* on reddit.com/prefs/apps |
| GitHub | public repos and stars | none (public API, 60 requests/hour per visitor IP) |

My Activity is the default import. YouTube leads; Google searches and News are supplementary (source weight 0.15 versus 0.85 for the YouTube export). URL-only and unavailable video titles are excluded, including from optional AI context. News titles are classified locally. The first AI selection (up to 240 entries) uses only YouTube; the explicit maximum run (up to 1,000 entries) can include up to 200 readable News titles after preview and consent. Google searches are never sent to this content analysis. AI News results replace the corresponding Google summary, keeping its lower source weight; disabling AI restores both originals. Activity weight halves every two calendar years; activity six or more calendar years old remains historical but no longer affects current interests. This is a product heuristic, not a validated psychological norm. Reimport older saved summaries to apply the new title filtering.

Further sources worth adding later (account access exists): Google "My Activity"
search history is already read from Takeout; Goodreads and Letterboxd CSV
exports (books and films); Steam (owned games and playtime via Steam Web API);
Strava (sports).

## Swiss programme database

`pnpm data:all` reads BFS enrolments and salaries, the Swiss universities' degree and continuing education lists, Swiss OpenAlex research profiles and directory entries. `pnpm data:build` builds the field files from existing outputs. Pass `--previous <directory>` to preserve first-seen dates and recover from incomplete source runs. `pnpm data:sample` rebuilds the bundled Swiss fixtures offline. Production reads the files at `WSIS_DATA_URL` or the existing data branch. Jobs refresh separately with `pnpm data:jobs`.

## Measurement

`lib/measure.ts` and `app/ui/measurement.tsx`, configured with the variables
under *Measurement* in `.env.example`; without them nothing loads.

- **Google tag** (gtag.js) with GA4 and Consent Mode v2. The
  country comes from `/api/config` (`x-vercel-ip-country`): EU/EEA and UK
  visitors are asked first (opt-in), everyone else, Switzerland included, gets
  a notice and runs until they refuse (opt-out, Art. 45c FMG). Where consent is
  missing, `NEXT_PUBLIC_CONSENT_MODE=advanced` (default) still loads the tag
  denied for cookieless pings; `basic` loads nothing. «Cookie settings» in the
  footer reopens the choice.
- **Events:** `page_view` by hand on each route with a cleaned address (only
  `utm_*` parameters survive; OAuth callbacks are never measured),
  `connect_source` (kind only), `generate_lead` (own result shown, once per
  session), `begin_checkout`, `purchase` (Stripe session id as transaction id,
  amount and currency from Stripe).
- **Never sent to Google measurement:** anything derived from the sources or the questionnaire.
  YouTube API data is under Google's Limited Use rules and may not reach
  advertising, not even as a field id.
- **Vercel Web Analytics** for cookieless page counts of every visitor
  (`NEXT_PUBLIC_VERCEL_ANALYTICS=1`).

The landing hero recognises Google Ads arrivals using nonempty
`gclid`, `gbraid`, `wbraid`, or `utm_source=google` with a paid medium (`cpc`,
`ppc`, `paidsearch`, `paid_search`, `paid-search`, `cpm`, `display`).
Other arrivals keep the free-start hero unless they are returning participants.
Sales-paused sites retain their normal entry.
Preview locally at `/schweiz?utm_source=google&utm_medium=cpc`.

### Google Ads paywall A/B test

`google-ads-paywall-v1` randomly assigns eligible unpaid Ads visitors 50/50:
`direct` shows the buy-first hero (local one-time price, AI analysis and TWINT
logo), `late` shows the usual free-start hero with payment on the results page.
Only the hero/badge change; other free entry links remain available. Prices,
Stripe payment and signed unlock checks remain the same.

Each site runs for **14 days from its first participant**. On the first eligible
visit after that deadline, one atomic Redis operation chooses the higher
**unique buyer / assigned browser** rate, using purchases made during that
14-day test and confirmed by webhook before selection. On the owner's explicit
request, selection happens even with small samples: this is an automatic
business rule, **not a statistically established winner**. Ties, including zero
sales, select `direct`. The saved winner is permanent for this experiment and
new eligible Ads visitors receive it; returning participants retain their
original assignment until its 14-day expiry. Rollout visitors do not enter the
randomised test totals. Later purchases cannot change the saved winner.

Assignment requires the existing measurement choice to permit it, a configured
Google tag, working browser storage and the production usage Redis connection.
A random browser UUID and variant persist for up to 14 days; the server stores
only its hash, site, variant, assignment time and checkout/purchase flags.
Checkout sends the validated hash/variant as Stripe metadata. Only verified,
paid Stripe webhook sessions count as purchases, deduplicated atomically;
repeat payments add revenue but not a second buyer. Attribution expires after
14 days per participant. Later purchases inside that window appear separately
from buyers within the fixed test window. Refusing measurement clears local
assignment and stops future attribution; existing aggregate counts remain.
Individual Redis identifiers expire within 90 days; the aggregate winner and
decision snapshot persist. Privacy notices describe this in DE/EN/FR/IT.

Without measurement permission or storage, tagged arrivals retain the direct
hero and are outside the experiment. Existing buyers are not newly enrolled.
The denominator is assigned browsers, not unique people or button clicks.
Cleared storage, bots, request failures and blockers affect coverage. Conversion
latency can favour the faster flow near the deadline; this fixed-window rule
does not wait an additional 14 days before choosing. Compare sites separately.
Revenue is gross paid revenue before refunds.

```sh
pnpm experiment:report
```

Uses the same `USAGE_REPORT_URL`, `USAGE_ADMIN_TOKEN` and optional Vercel bypass
as `usage:report`. The protected `GET /api/paywall-experiment` reports each site's
start/deadline, saved winner and decision snapshot, assigned visitors, unique
checkouts/buyers, payments and revenue. No GA4 custom dimensions are required.
Do not use synthetic production arrivals to test assignment: they affect
conversion denominators. The actual Redis/Lua integration test runs against a
disposable local Redis with `REDIS_TEST_CLI` and `REDIS_TEST_PORT`.

### Free aggregate usage statistics

No Vercel Custom Events subscription is needed. The counters live in a
dedicated **Free** Upstash Redis database from the Vercel Marketplace, connected
to Production only so preview deployments don't count:

```sh
vercel integration add upstash/upstash-kv --plan free -m primaryRegion=fra1 \
  -e production --prefix USAGE_ --no-env-pull
```

The integration sets `USAGE_KV_REST_API_URL` and `USAGE_KV_REST_API_TOKEN`
(plus a few unused ones). `--no-env-pull` keeps it from overwriting
`.env.local`. Then add the switch and the admin secret:

```dotenv
NEXT_PUBLIC_USAGE_STATS=1
USAGE_ADMIN_TOKEN=YOUR-RANDOM-ADMIN-SECRET
```

A database created by hand on upstash.com works too, with
`USAGE_REDIS_REST_URL` and `USAGE_REDIS_REST_TOKEN` instead.

Generate the admin secret with `openssl rand -hex 32`. Only the first setting
is public; never prefix the other variables with `NEXT_PUBLIC_`. Redeploy after
setting them. No new packages are required. The free tier has quotas; collection
can stop when those are reached. Stay on Free to avoid paid overages. See
[Upstash pricing](https://upstash.com/pricing/redis). This feature still uses
normal hosting requests and function execution within your hosting allowance.

Read a report locally (set `USAGE_REPORT_URL` to your deployed site and
`USAGE_ADMIN_TOKEN` in your local environment or `.env.local`):

```sh
pnpm usage:report 2026-10
pnpm usage:report 2026-10-20
pnpm usage:report 2026-10 --min=10
```

If Vercel Bot Protection is enabled, also set `VERCEL_AUTOMATION_BYPASS_SECRET`
in `.env.local` to the project's **Settings → Deployment Protection → Protection
Bypass for Automation** secret. The script sends it in the
`x-vercel-protection-bypass` header, alongside the separate admin authorization.
Vercel's browser challenge otherwise returns HTTP 429 before `/api/usage` runs;
retrying cannot solve that challenge. See
[Vercel's automation access documentation](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation).
Keep both secrets private and out of URLs. This requires no app deployment.

The protected `GET /api/usage?month=YYYY-MM` returns UTC monthly counts;
`GET /api/usage?day=YYYY-MM-DD` returns daily counts for **Europe/Zurich**
(including daylight saving time), with `collectingSince` recording the first
day counted. Daily history starts with this rollout, without backfilling.
The CLI labels the first day as partial and distinguishes unavailable or expired
history from an empty report. Monthly counters remain unchanged; summing Swiss
days can differ from a UTC month around its boundaries.
Both reports are ordered by frequency and require the admin secret as a Bearer header; it must
not be placed in URLs or browser code. The script prints event and source
tables, profile codes and their first fields, and programme ranks per profile.
`--min=N` (default 5) hides profile and programme-rank combinations counted
fewer than N times. The same counters can be
inspected in the Upstash console.

- Imports: count recognised source types only after a successful upload,
  sign-in or GitHub import. No filenames, contents, questionnaire answers or
  error text are sent.
- Events: `result` counts an own result (not shared links) once per page
  load: opening the same result again in the tab, for example with «Mein
  Resultat» or back from a programme page, adds nothing (in-memory, nothing is
  stored). `unlock` counts each paid Stripe session exchanged for a token in
  `/api/unlock`. Neither counts people: a reload or a new tab counts again. A
  browser with measurement switched off sends a header so that its unlock is
  not counted. Until 3 December 2026 every visit to the result page counted;
  in December 2026, 12 of 32 results were one IAS profile with identical first
  fields, most likely one person reopening the result.
- Programmes returned by the API are no longer counted (since December 2026):
  the teaser stopped counting in October and the lists load every match at
  once, beyond the old 100-item limit. The report still prints the table for
  older months that hold such counters.
- Profiles: with each `result` event the browser sends the result's coarse
  profile class and its first three fields, to check whether interests lead to
  plausible fields. The class is whether the profile rests on the
  questionnaire, imported data or both, and the three-letter Holland code, or
  `flat`/`careless` instead of the code. The server accepts only these
  allowlisted values (`parseProfile` in `lib/usage-stats.ts`) and counts one
  `{kind: 'profile', basis, code, rank, field}` counter per place. No answers,
  scores, source types or programmes are attached. Counts describe results per
  page load, not people, and carry no empirical validity on their own (see
  `docs/validation/PILOT_PROTOCOL.md`). For the same check without any
  visitor data, `pnpm validation:profiles` runs synthetic profiles through the
  scoring.
- Storage: one aggregate hash per UTC month and one per Swiss calendar day.
  Monthly counters expire 90 days after month end; daily counters expire at
  00:00 UTC 91 days after the day's date (at least 90 days after local day end).
  One persistent calendar date marks when daily collection began.
  No individual event records, exact timestamps, IPs, user agents,
  cookies, visitor IDs or links of source types or programmes to single results are stored.
  Upstash receives server-side counter commands, not visitor requests.
- Opt-out: the privacy page has a switch that stores `wsis:usage-optout` in
  `localStorage`. While it is set, the browser sends none of these counters or
  the questionnaire groups below (`lib/usage-optout.ts`). Nothing is stored
  unless someone uses the switch. Use it in your own browsers to keep your
  tests out of the statistics.
- No new consent prompt or advertising integration.
  Existing Google measurement remains separately controlled. Hosting providers
  still process connection metadata: configure access-log retention separately.
  Cookie-free counters alone do not guarantee a consent exemption in every
  jurisdiction; assess the deployment's full processing and privacy notice.
- Daily and monthly writes share one atomic operation, are bounded to 20,000 categories per period, and fail without
  breaking imports or recommendations. There is no visitor fingerprinting for
  deduplication or abuse controls: bots can distort these approximate totals.
  Storage errors produce only a generic warning, without event payloads.

The usage report also lists concrete Bachelor and Master recommendations grouped by site
(`ch` for the Swiss site), programme country, profile basis and code, list, displayed
rank, degree, catalogue ID, name and institution. Each place counts once per result and page
load, for the first programme rendered there, so a count is the number of results with that
programme at that place; a list mounted again for the same result adds nothing. Later reorders (personal comparison, a stored content analysis) add
nothing; lists wait until a stored analysis has been read. Lists narrowed by the value filter,
institution type, tuition limit, English-only or the explorer's own filters (country, level,
search, city) are not counted. The top list and the match-sorted explorer have separate
counters; the explorer counts when rendered, also below the fold. Expansion and further
explorer pages count the new places. Shared results, CSV downloads, demo data, other sort
orders and locked teasers do not count. Rows carry `v: 2`; rows from the first days of
December 2026 counted every new programme/place pair and are left out of the report.
The backend resolves programme metadata against the catalogue. Counts can start only
after deployment; old API-output totals cannot reconstruct historical ranks.
Use `npm run usage:report -- 2026-12 --programme-site=ch` to restrict this
programme table to the Swiss site. Existing site-wide aggregate tables retain their scope.

### Monthly questionnaire comparison

Run `npm run usage:report -- 2026-12 --dashboard` for the Swiss monthly comparison and a private offline dashboard in `private-reports/`. The [measurement definitions](docs/validation/GROUP-COMPARISONS.md) describe the denominators, pruning and alternative weights. Group reports use existing owner authentication.

Previously volunteered questionnaires are still available through the restricted `usage:cases` export until their existing 90-day expiry after month end. New individual submissions are closed.

The privacy page describes exactly what is switched on.

## Paywall

`/api/checkout` creates a Stripe Checkout session (plain REST, no SDK);
`/freigeschaltet` exchanges the paid session for an HMAC-signed token
(`lib/server/token.ts`, valid 12 months) stored in the browser; `/api/programmes`
and `/api/research` require it. No database. Free tier: `/api/teaser` (aggregate
counts and fields only, excluding the top field; no programme records).
The best programme appears directly below the top field in results; its details
are fetched through `/api/programmes` only after unlock.

After payment, `/api/stripe/webhook` emails the buyer a personal access link using
the Checkout email address and the existing Infomaniak SMTP settings. This runs
independently of the browser redirect. The email does not contain questionnaire
answers: it explains how to reopen the report in the original browser or complete
the questionnaire if no profile is present. Checkout records the interface locale
for German, English, French or Italian email copy.

Register a Stripe webhook for `checkout.session.completed` and
`checkout.session.async_payment_succeeded`, pointing to the canonical HTTPS
`/api/stripe/webhook` URL. Set its `STRIPE_WEBHOOK_SECRET` in the deployment.
The endpoint verifies the raw-body signature and timestamp, ignores unpaid,
subscription and unrelated-site sessions, and preserves the existing paid-session
check on the access link. SMTP or Redis failures return 503 so Stripe retries.
The existing USAGE Redis stores only a SHA-256 session identifier and a sent marker
for 400 days, plus a short concurrent-delivery lock. SMTP cannot guarantee exactly
once delivery if a process stops after the mail is accepted but before the marker
is saved; retries prefer a possible duplicate over a missing access email.
Ensure Vercel Bot Protection allows Stripe to reach this signed endpoint. Test
deliveries must reach the handler, not a browser challenge.

Right of withdrawal: every site and every buyer gets 14 days to withdraw
without giving a reason, also after opening the report, so checkout asks for
no waiver. `lib/site/withdrawal-text.ts` holds the notice and model form in
German (regionalised for Germany and Austria), English, French and Italian.
The terms show it in full, the buy buttons and Stripe Checkout
(`custom_text[submit]`) show a one-sentence note, and the payment email carries
the notice and form as the confirmation on a durable medium. Refunds are issued
by hand in the Stripe dashboard.

Owner recovery: `POST /api/stripe/recover-email` with the existing
`Authorization: Bearer <USAGE_ADMIN_TOKEN>` and JSON `{ "session_id": "cs_…",
"locale": "it-CH" }` rechecks the actual session in Stripe and sends to its
recorded buyer only. The optional locale corrects old Swiss language redirects.
It uses the same duplicate protection; it cannot grant access to an unpaid session.

The Swiss report costs CHF 19. Checkout uses the
Stripe price with lookup key `wsis_report` (or `STRIPE_PRICE_ID`) only when
its amount matches the displayed price in the selected currency. Otherwise
the amount is sent as `price_data`, so an old Stripe price cannot override
the current price. The one-time report has a fixed price with no discount,
struck-through price or promotion codes. Run `pnpm stripe:setup` to update
the stored Stripe prices as well. For TWINT on the Swiss site, enable it in the Stripe dashboard
(payment methods); Checkout shows it automatically for CHF.

**Plans for organisations** (`/organisations`, `/organisationen`): 100, 1,000
or unlimited full reports a month, CHF 49, 174 or 474 a month billed
yearly, 59, 209 or 569 billed monthly (about 17% more), in CHF (`ORG_PRICES`). After Checkout the organisation
gets a student link (`/start?org=…`) and an admin link to its dashboard
(usage, Stripe customer portal). Both are the subscription id signed with
`WSIS_TOKEN_SECRET` under different prefixes; nothing is stored on our side.
A student's unlock through the link sends a Stripe meter event
(`wsis_report`); the meter's count for the calendar month enforces the limit.

`pnpm stripe:setup` creates the products, prices (with a currency option per
currency) and the meter from `lib/pricing.ts`, and moves a lookup key to a new
price when an amount changes. Run it with `STRIPE_SECRET_KEY=…` or
`STRIPE_CLI=live` (a logged-in Stripe CLI whose key may write Products, Prices
and Meters). The site's own key needs: Checkout Sessions write, Prices read,
Subscriptions read, Billing Meters read, Meter Events write, Customer portal
write. Enable the customer portal in the Stripe dashboard (Settings → Billing →
Customer portal) so organisations can change plans, see invoices and cancel.

Every organisation plan starts with a 14-day free trial (`TRIAL_DAYS`, Stripe
trial on Checkout, card required). During the trial, the plan's normal monthly
report limit applies, including unlimited reports for the Institution plan.
Usage is counted from the start of the calendar month. The first invoice comes
after the trial; cancelling before then means no payment.

**For teachers** (`/teachers`, `/lehrpersonen`): a free 45-minute lesson with a
printable worksheet (the print styles reduce the page to the sheet) and a
ready-made text and HTML link for school websites. That link points to the
home page; the student link of a plan unlocks reports and belongs on intranets
and in emails, never on a public page.

## Swiss programme readings

`pnpm data:pages` discovers Swiss programme pages. `pnpm data:facts` processes their public descriptions. Production reads existing Swiss readings from the configured private facts store. The catalogue and jobs scrapers make no LLM calls.

```sh
pnpm data:facts --data scrapers/dist --out scrapers/out/ch-facts.json
```

This previews the number of changed readings without an API key or model calls. To process them, add a per-run budget, for example `--max-usd 0.50`. The reader reserves estimated input and maximum output costs before each batch. Keep the same output path to resume without paying again for completed pages. For a new output file, `--previous <file>` seeds it with existing Swiss readings. A failed request is not retried in the same run. The optional multi-model ensemble and forced rereads require their respective flags.

## Infomaniak AI and data processing

Interactive AI calls use `google/gemma-4-31B-it` at Infomaniak: export content
classification, personal programme comparisons and public description translations.
The offline reader for public programme pages uses Anthropic on the owner’s request;
see the facts database section above.
There is no runtime fallback to another provider. Gemma is a Google-developed model;
the inference endpoint is Infomaniak, not Google. The separate private blog
automation described below is outside this migration.

Set `INFOMANIAK_API_TOKEN` and `INFOMANIAK_PRODUCT_ID` in `.env.local` and in
each Vercel deployment environment that should run interactive AI. Local credentials do not configure
Vercel or GitHub automatically. Never use `NEXT_PUBLIC_` for these values.
`ANTHROPIC_API_KEY` is used by the offline public-page reader and the explicitly
invoked benchmark; it is not used for personal analyses.
Daily and per-purchase dollar budgets remain in place; Gemma costs are reserved
at a deliberately conservative 2 USD/CHF, not represented as an actual exchange
rate. The offline reader reserves conservative $1/$5-per-million-token estimates
(above Haiku 5.5’s current prices), retaining reservations on failed requests. Personal comparison groups get up to 40 seconds, with any retry
bounded by a shared 50-second deadline. Offline facts use groups of three and
a 120-second timeout.

Privacy review, 2026-10-13:

- Infomaniak's [DPA/AVV](https://www.infomaniak.com/documents/privacy/DPA/Data_Processing_Agreement_%28DPA%29.pdf)
  states that it forms part of the general terms. Retain the terms applicable
  to the organisation's account; this code change does not sign a new agreement
  or verify the account's contractual records. Its general transfer clause alone
  is not an exclusive Switzerland guarantee.
- The [AI product commitment](https://www.infomaniak.com/de/hosting/ai-services)
  specifies Swiss infrastructure. Advertising is scoped to AI processing at
  Infomaniak, not all website processing (Vercel, Stripe and other processors).
- [LLM API terms, article 6](https://welcome.infomaniak.com/api/components/cgu/latest?id=87&locale=en_GB)
  exclude training with prompts/responses but allow temporary processing and
  operational/billing metadata. No documented zero-retention request setting
  was found. `cache: 'no-store'` controls our fetch cache, not provider retention.
- Requests are stateless, contain no conversation/user IDs, forbid redirects,
  and are not cached or logged with their content. Personal results stay in the
  browser. Cost counters contain usage amounts and hashed purchase references,
  not prompts. Public programme readings and translations are stored for reuse.
- Consent text names Infomaniak; the remembered consent key changes. Existing
  content analyses remain local, but cannot automatically trigger a comparison
  with the new provider until the person agrees. Pending content batches from
  the old provider are not resumed as part of a new analysis.

The repeatable synthetic comparison is `scripts/ai-comparison.mjs`. An explicit
`--run --with-gemma --provider infomaniak-gemma --repeats 1 --out <new-folder>`
uses the production Infomaniak transport. Reports contain invented data only.
Existing reports retain their original provider settings and prompts.

## Blog and deployment

Swiss articles live in `content/blog`. Run `pnpm blog:index` after editing them. The site also reads Swiss articles from the configured blog branch. See [deployment instructions](deploy/README.md) for building and publishing the production image.
