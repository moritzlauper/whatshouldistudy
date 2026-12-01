import { boundedJson } from '@/lib/server/limited-body.ts'
import { countUsage, usageConfigured } from '@/lib/server/usage.ts'
import { bearer, paymentMode, verifyToken } from '@/lib/server/token.ts'
import { getCatalogue } from '@/lib/server/data.ts'
import { validImpressions, impressionCounters } from '@/lib/programme-impressions.ts'

export async function POST(req: Request) {
  const status = (code: number) => new Response(null, { status: code, headers: { 'Cache-Control': 'private, no-store' } })
  if (!usageConfigured()) return status(204)
  if (req.headers.get('sec-fetch-site') === 'cross-site') return status(403)
  if (paymentMode() !== 'off' && !verifyToken(bearer(req))) return status(401)
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return status(415)
  const body = await boundedJson(req, 8000)
  if (!validImpressions(body)) return status(400)
  const catalogue = await getCatalogue(body.country)
  if (catalogue) await countUsage(impressionCounters(body,catalogue.programmes))
  return status(204)
}
