/**
 * The facts database. the AI reads the official page of every programme we have
 * a link for and keeps what it said as facts: how strongly the programme involves
 * each interest type, which school subjects it needs, and what to check before
 * deciding. Page texts are not kept, only their hashes, so a page that has not
 * changed is not sent to the model again. Pages are read one at a time, one
 * request every 1.5 seconds, and only where robots.txt allows it, as the Swiss
 * university scraper does.
 *
 * With --ensemble the interest profile of each read page is also rated by
 * three models in three runs each (RATING_MODELS × RATING_RUNS), and the mean
 * and spread are kept with the reading. A page is rated again only when its
 * text changed. All calls count against the same --max-usd cap.
 *
 * A short overview page that links to the programme's own page on the same site
 * is read together with that page (scrapers/lib/programme-page-text.ts). The
 * hash covers both, so such a programme is read again once the link is found.
 *
 * --institution limits which pages this run reads to one institution, by its
 * name in the data. All other readings are kept as they are.
 *
 *   node scrapers/programme-facts.ts --data <dir> --previous <file> --out <file>
 *        [--country CH] [--limit 20] [--max-usd <budget>] [--reread] [--ensemble] [--institution <name>]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { factsAiConfigured, completeFacts } from './lib/facts-ai.ts'
import { exactBatch } from '../lib/ai-batch.ts'
import { mayReadPage, programmeCountry } from '../lib/programme-countries.ts'
import { isContinuing } from '../lib/programmes.ts'
import { emptyPageIndex, programmePage, type PageIndex } from './lib/programme-pages.ts'
import { programmePageText } from './lib/programme-page-text.ts'
import { FACTS_SCHEMA, FACTS_SYSTEM, RATING_MODELS, RATING_PRICES, RATING_RUNS, RATING_SCHEMA, RATING_SYSTEM, batches, costMicroUsd, hashText, isUnchanged, normaliseFact, normaliseRating, summariseRatings, type PageMember, type StoredFact } from './lib/facts.ts'
import { storedFactProblem } from '../lib/facts-store.ts'
import { translateStoredFacts } from './lib/facts-translations.ts'
import { log } from './lib/common.ts'
import { fetchSite } from './lib/site-fetch.ts'

interface Row {
  id: string
  name: string
  institution: string
  institutionUrl?: string
  city?: string
  level: string
  country: string
  url?: string
  source?: string
  focus?: string[]
  languages?: string[]
}

const MAX_CHARS = 7000
const MIN_CHARS = 200

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(name)
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

function loadRows(dir: string): Row[] {
  const folder = join(dir, 'programmes')
  if (!existsSync(folder)) throw new Error(`no programmes folder in ${dir}`)
  const rows = readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => (JSON.parse(readFileSync(join(folder, f), 'utf8')) as { programmes?: Row[] }).programmes ?? [])
  return [...new Map(rows.map((r) => [r.id, r])).values()]
}

const get = (url: string) => fetchSite(url, 15_000)

function block(r: Row, evidence: string): string {
  return [
    `<programme id="${r.id}">`,
    `Name: ${r.name}`,
    `Institution: ${r.institution}${r.city ? `, ${r.city}` : ''}`,
    `Level: ${r.level}`,
    r.focus?.length ? `Listed focus areas: ${r.focus.join('; ')}` : '',
    r.languages?.length ? `Languages: ${r.languages.join(', ')}` : '',
    evidence,
    '</programme>',
  ]
    .filter(Boolean)
    .join('\n')
}

function batchInput(group: Array<{ r: Row; page: PageMember }>): string {
  const pages = new Map<string, string>()
  const programmes = group.map(({ r, page }) => {
    const first = pages.get(page.text)
    pages.set(page.text, first ?? r.id)
    return block(r, first ? `Official page text: same as programme ${first} above.` : `Official page text:\n${page.text}`)
  })
  return `Programmes:\n${programmes.join('\n\n')}`
}

async function main() {
  const dataDir = arg('--data', '')
  const outFile = arg('--out', '')
  // Use the latest checkpoint on resume; --previous seeds a new output file.
  const previousFile = existsSync(outFile) ? outFile : arg('--previous', outFile)
  const country = programmeCountry(arg('--country', 'CH'))
  const pagesFile = arg('--pages', '')
  const index: PageIndex = pagesFile && existsSync(pagesFile) ? JSON.parse(readFileSync(pagesFile, 'utf8')) : emptyPageIndex()
  const requestedLimit = Number(arg('--limit', '0'))
  if (!Number.isInteger(requestedLimit) || requestedLimit < 0) throw new Error('Invalid --limit')
  const limit = requestedLimit || Infinity
  const maxUsd = Number(arg('--max-usd', '0'))
  if (!Number.isFinite(maxUsd) || maxUsd < 0) throw new Error('Invalid --max-usd')
  // Read every page again, also those whose text did not change (after a change to the prompt).
  const reread = process.argv.includes('--reread')
  const ensemble = process.argv.includes('--ensemble')
  const institution = arg('--institution', '').trim()
  const translateOnly = process.argv.includes('--translate-only')
  if (!outFile || (translateOnly ? !previousFile : !dataDir)) throw new Error('usage: --data <dir> --out <file> [--previous <file>] [--country CH] [--limit N] [--max-usd <budget>]; or --translate-only --previous <file> --out <file>')
  if (maxUsd > 0 && !factsAiConfigured()) throw new Error('ANTHROPIC_API_KEY is required for a paid run')
  if (!existsSync(previousFile) && (process.argv.includes('--previous') || translateOnly)) throw new Error('Previous readings file not found')
  const snapshot = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, 'utf8')) : null
  if (existsSync(previousFile) && (!snapshot || snapshot.country !== country || !snapshot.programmes || typeof snapshot.programmes !== 'object' || Array.isArray(snapshot.programmes))) {
    throw new Error('Expected a Swiss programme readings file')
  }
  const previous: Record<string, StoredFact> = snapshot?.programmes ?? {}
  function save(programmes: Record<string, StoredFact>) {
    mkdirSync(dirname(outFile), { recursive: true })
    const temp = `${outFile}.${process.pid}.tmp`
    writeFileSync(temp, JSON.stringify({ updated: new Date().toISOString(), country, programmes }) + '\n')
    renameSync(temp, outFile)
  }
  if (translateOnly) {
    const result = await translateStoredFacts(previous, maxUsd, limit, undefined, ({ translated, failed, remaining }, programmes) => {
      if (maxUsd > 0) save(programmes)
      if ((translated + failed) % 25 === 0 || remaining === 0) log(`${country}: ${translated} translated, ${failed} failed, ${remaining} remaining`)
    })
    if (maxUsd > 0) save(result.programmes)
    log(`${country}: ${result.translated} translated, ${result.failed} failed, ${result.remaining} remaining; about $${(result.spendMicro / 1e6).toFixed(3)}`)
    return
  }
  // Continuing education is not read: the readings cost money and serve the degree ranking.
  const rows = loadRows(dataDir).filter((r) => r.country === country && !isContinuing(r.level) && mayReadPage(r))
  if (!rows.length) throw new Error(`No programme data for ${country}; keeping previous readings`)

  // A programme gets its own page: the checked one, else the feed's link. A homepage describes no programme.
  const candidates = rows
    .filter((r) => !institution || r.institution === institution)
    .flatMap((r) => {
      const url = programmePage(r, index)
      if (!url) return []
      return [{ r, url }]
    })
    .sort((a, b) => (index.attempts[a.r.id] ?? '').localeCompare(index.attempts[b.r.id] ?? '') || (previous[a.r.id]?.at ?? '').localeCompare(previous[b.r.id]?.at ?? '') || a.r.id.localeCompare(b.r.id))
    .slice(0, limit)
  log(`${country}: ${candidates.length} programmes with a page of their own${institution ? ` at ${institution}` : ''}, of ${rows.length} in the data`)
  if (institution && !candidates.length) throw new Error(`No programme pages for ${institution}; keeping previous readings`)

  const byUrl = new Map<string, typeof candidates>()
  for (const c of candidates) byUrl.set(c.url, [...(byUrl.get(c.url) ?? []), c])

  const toRead: Array<{ r: Row; page: PageMember }> = []
  // Every page read in this run, for the rating ensemble, which also rates unchanged pages not yet rated.
  const fetched = new Map<string, { r: Row; page: PageMember }>()
  const stats = { pages: 0, unchanged: 0, unreadable: 0, refused: 0, calls: 0, fresh: 0, spendMicro: 0 }

  for (const [url, members] of byUrl) {
    for (const { r } of members) index.attempts[r.id] = new Date().toISOString()
    // The shared site reader checks and caches robots rules before fetching a page.
    const discovered = members.find(({ r }) => index.pages[r.id]?.url === url)?.r
    // Only a page read for one programme may follow that programme's link.
    const res = await programmePageText(url, get, discovered, members.length === 1 ? members[0].r : undefined)
    stats.pages++
    const text = res.status === 200 ? res.text.slice(0, MAX_CHARS) : ''
    if (res.status === 403) { stats.refused += members.length; continue }
    if (text.length < MIN_CHARS) {
      stats.unreadable += members.length
      log(`no readable text at ${url} (HTTP ${res.status || 'error'}, ${text.length} characters)`)
      continue
    }
    const hash = hashText(text)
    for (const { r } of members) fetched.set(r.id, { r, page: { url, hash, text } })
    for (const { r } of members) {
      if (!reread && isUnchanged(previous[r.id], url, hash)) stats.unchanged++
      else toRead.push({ r, page: { url, hash, text } })
    }
  }

  if (!maxUsd) {
    log(`Preview: ${toRead.length} readings due, ${stats.unchanged} unchanged. No model calls. Set --max-usd to process changes.`)
    return
  }
  const known = new Set(rows.map((r) => r.id))
  const merged = Object.fromEntries(Object.entries(previous).filter(([id]) => known.has(id)))
  const at = new Date().toISOString().slice(0, 10)
  for (const group of batches(toRead, 3)) {
    const sent = new Map(group.map((x) => [x.r.id, x.page]))
    const input = batchInput(group)
    const maxTokens = 4800 * group.length
    const reserveMicro = costMicroUsd({ input_tokens: Buffer.byteLength(FACTS_SYSTEM + JSON.stringify(FACTS_SCHEMA) + input) + 256, output_tokens: maxTokens })
    if (stats.spendMicro + reserveMicro > maxUsd * 1e6) {
      log(`Remaining budget below the reservation for the next batch; keeping previous readings`)
      break
    }
    stats.spendMicro += reserveMicro
    stats.calls++
    try {
      const response = await completeFacts({ maxTokens, schema: FACTS_SCHEMA, timeoutMs: 120_000, system: FACTS_SYSTEM, input })
      stats.spendMicro += costMicroUsd(response.usage) - reserveMicro
      if (!response.complete) throw new Error('Incomplete facts')
      const out = JSON.parse(response.text) as { programmes?: unknown[] }
      for (const raw of exactBatch(out.programmes, new Set(sent.keys()))) {
        const fact = normaliseFact(raw, sent, at)
        if (!fact || storedFactProblem(fact)) continue
        merged[fact.id] = fact
        stats.fresh++
      }
    } catch {
      // A failed request may still be billed. Leave these readings for a later run.
      log(`Model call failed for ${group.length} programmes; stopping this run`)
      process.exitCode = 1
      break
    }
    save(merged)
  }
  if (ensemble && !process.exitCode) await rateEnsemble(merged, fetched, stats, maxUsd, () => save(merged))
  save(merged)
  if (pagesFile) {
    mkdirSync(dirname(pagesFile), { recursive: true })
    writeFileSync(pagesFile, JSON.stringify(index))
  }
  log(
    `done: ${Object.keys(merged).length} readings kept; ${stats.fresh} new, ${stats.unchanged} pages unchanged, ` +
      `${stats.unreadable} unreadable, ${stats.refused} refused by robots.txt; ${stats.calls} model calls, about $${(stats.spendMicro / 1e6).toFixed(3)}`,
  )
}

/**
 * Rates the interest profile of every read page that has no current ensemble
 * rating: each model in each run, three programmes per call. A page keeps the
 * mean and spread of whatever ratings came back, at least two.
 */
async function rateEnsemble(
  merged: Record<string, StoredFact>,
  fetched: Map<string, { r: Row; page: PageMember }>,
  stats: { calls: number; spendMicro: number },
  maxUsd: number,
  checkpoint: () => void,
) {
  const due = Object.values(merged)
    .filter((f) => f.enough && fetched.get(f.id)?.page.hash === f.hash && f.rating?.hash !== f.hash)
    .map((f) => fetched.get(f.id)!)
  log(`ensemble: ${due.length} pages to rate with ${RATING_MODELS.length} models × ${RATING_RUNS} runs`)
  let rated = 0
  for (const group of batches(due, 3)) {
    const input = batchInput(group)
    const ratings = new Map<string, { scores: number[][]; models: string[] }>(group.map((x) => [x.r.id, { scores: [], models: [] }]))
    for (const model of RATING_MODELS) {
      const price = RATING_PRICES[model]
      // Input at the model's price plus a generous output allowance, reserved before the call.
      const reserveMicro = costMicroUsd({ input_tokens: Buffer.byteLength(RATING_SYSTEM + JSON.stringify(RATING_SCHEMA) + input) + 256, output_tokens: 4000 }, price)
      for (let run = 0; run < RATING_RUNS; run++) {
        if (stats.spendMicro + reserveMicro > maxUsd * 1_000_000) break
        stats.spendMicro += reserveMicro
        stats.calls++
        try {
          const response = await completeFacts({ maxTokens: 4000, schema: RATING_SCHEMA, timeoutMs: 120_000, system: RATING_SYSTEM, input }, model)
          stats.spendMicro += costMicroUsd(response.usage, price) - reserveMicro
          if (!response.complete) throw new Error('Incomplete rating')
          for (const raw of (JSON.parse(response.text) as { programmes?: unknown[] }).programmes ?? []) {
            const id = raw && typeof raw === 'object' ? (raw as { id?: unknown }).id : undefined
            const scores = normaliseRating(raw)
            const slot = typeof id === 'string' ? ratings.get(id) : undefined
            if (slot && scores && slot.scores.length < RATING_MODELS.length * RATING_RUNS) {
              slot.scores.push(scores)
              slot.models.push(model)
            }
          }
        } catch {
          log(`rating call to ${model} failed; stopping the ensemble`)
          process.exitCode = 1
          return
        }
      }
    }
    for (const x of group) {
      const got = ratings.get(x.r.id)!
      const rating = summariseRatings(got.scores, x.page.hash, got.models)
      if (rating) {
        merged[x.r.id] = { ...merged[x.r.id], rating }
        rated++
      }
    }
    checkpoint()
    if (stats.spendMicro >= maxUsd * 1_000_000) {
      log(`spending cap of $${maxUsd} reached during the ensemble; the rest is rated in the next run`)
      break
    }
  }
  log(`ensemble: ${rated} pages rated`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
