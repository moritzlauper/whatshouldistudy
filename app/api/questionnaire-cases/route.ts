import { timingSafeEqual } from 'node:crypto'
import { redis, usageConfigured } from '@/lib/server/usage.ts'
import { validMonth } from '@/lib/usage-stats.ts'

const headers = { 'Cache-Control': 'private, no-store' }
const status = (code: number) => new Response(null, { status: code, headers })
const key = (month: string) => 'wsis:questionnaire-cases:v1:' + month

// Old clients must also stop uploading individual forms. Existing exports keep their original expiry.
export function POST() { return status(410) }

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
