import { timingSafeEqual } from 'node:crypto'
import { validCase } from '@/lib/questionnaire-case.ts'
import { boundedJson } from '@/lib/server/limited-body.ts'
import { redis, usageConfigured } from '@/lib/server/usage.ts'
import { usagePeriods, validMonth } from '@/lib/usage-stats.ts'

const headers = { 'Cache-Control': 'private, no-store' }
const status = (code: number) => new Response(null, { status: code, headers })
const key = (month: string) => 'wsis:questionnaire-cases:v1:' + month
const save = `
if redis.call('HEXISTS',KEYS[1],ARGV[1]) == 1 then return 1 end
if redis.call('HLEN',KEYS[1]) >= 5000 then return 0 end
redis.call('HSET',KEYS[1],ARGV[1],ARGV[2])
redis.call('EXPIREAT',KEYS[1],ARGV[3])
return 1`

export async function POST(req: Request) {
  if (!usageConfigured()) return status(503)
  if (req.headers.get('sec-fetch-site') === 'cross-site') return status(403)
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return status(415)
  const body = await boundedJson(req, 24_000) as Record<string, unknown> | null
  if (!body || body.consent !== true || typeof body.ticket !== 'string' || !validCase(body.data)) return status(400)
  // One random ticket per submitted snapshot. Retrying around midnight uses the original month's hash.
  const match = /^(20\d\d-(?:0[1-9]|1[012])):([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.exec(body.ticket)
  if (!match) return status(400)
  const period = usagePeriods(new Date(match[1] + '-01T12:00:00Z'))
  if (period.month > usagePeriods().month || period.monthExpiry <= Date.now()/1000) return status(400)
  try {
    return status(await redis(['EVAL', save, 1, key(period.month), match[2], JSON.stringify(body.data), period.monthExpiry]) === 1 ? 204 : 503)
  } catch { return status(503) }
}

export async function GET(req: Request) {
  const expected = process.env.USAGE_ADMIN_TOKEN
  const have = Buffer.from(req.headers.get('authorization') ?? '')
  const want = Buffer.from('Bearer ' + expected)
  if (!expected || have.length !== want.length || !timingSafeEqual(have,want)) return status(401)
  const query = new URL(req.url).searchParams
  const month = query.get('month') ?? ''
  const cursor = query.get('cursor') ?? '0'
  if (!validMonth(month) || !/^\d{1,20}$/.test(cursor)) return status(400)
  if (!usageConfigured()) return status(503)
  try {
    const [next, entries] = await redis(['HSCAN',key(month),cursor,'COUNT',25]) as [string,string[]]
    const cases = []
    for (let i=0; i<entries.length; i+=2) cases.push({ id: entries[i], ...JSON.parse(entries[i+1]) })
    return Response.json({ month, cursor: String(next), cases }, { headers })
  } catch { return status(503) }
}
