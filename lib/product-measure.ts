import type { Results, SourceId } from './engine/types.ts'
import { withBase } from './site.ts'
import { parseImport, parseProfile, PROFILE_FIELDS, USAGE_STATS } from './usage-stats.ts'
import { usageOptedOut } from './usage-optout.ts'
import type { ProfileReport } from './usage-stats.ts'

/** Only a source category; no cookies, identifiers, filenames or source contents. */
export function measureImport(source: SourceId) {
  const body = parseImport({ source })
  if (body) send(body)
}

// In-memory only, like the questionnaire groups: opening the same result again in this tab
// («Mein Resultat» once more, back from a programme page) is not a new result. Without this, one
// person reopening a result pushed a single profile past the report's threshold of five.
const shownResults = new Set<string>()

/** Key of one result for the counters: its profile class and first fields, nothing else. */
export const resultKey = (profile: ProfileReport | null) => JSON.stringify(profile)

/**
 * That an own result was shown, with its Holland code and first three fields
 * for checking the matching. No answers, scores or source types. Counted once
 * per result and page load: a reload or a new tab counts again, because nothing
 * is stored to recognise a visitor.
 */
export function measureResultShown(results: Results) {
  const profile = resultProfile(results)
  const key = resultKey(profile)
  if (shownResults.has(key)) return
  shownResults.add(key)
  send(profile ? { event: 'result', profile } : { event: 'result' })
}

export function resultProfile(results: Results): ProfileReport | null {
  const questionnaire = results.riasec.from.includes('questionnaire')
  const data = results.sources.some((s) => s.id !== 'questionnaire')
  return parseProfile({
    basis: questionnaire && data ? 'both' : questionnaire ? 'questionnaire' : 'data',
    // A careless or flat profile has no code worth reading.
    code: results.quality?.careless ? 'careless' : results.quality?.flat ? 'flat' : results.riasec.code,
    fields: results.fields.slice(0, PROFILE_FIELDS).map((f) => f.id),
  })
}

function send(body: object) {
  if (!USAGE_STATS || usageOptedOut()) return
  void fetch(withBase('/api/usage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  }).catch(() => {})
}
