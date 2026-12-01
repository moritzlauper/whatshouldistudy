import { boundedJson } from '@/lib/server/limited-body.ts'
import { redis, usageConfigured } from '@/lib/server/usage.ts'
import { STUDY_SITES, STUDY_VERSION, studyCells } from '@/lib/study-groups.ts'
import { usagePeriods } from '@/lib/usage-stats.ts'
import { studyKey } from '@/lib/server/study-report.ts'
import type { SiteId } from '@/lib/site/config.ts'

const status = (code: number) => new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })
const increment = `
for i=2,#ARGV do redis.call('HINCRBY',KEYS[1],ARGV[i],1) end
redis.call('EXPIREAT',KEYS[1],ARGV[1])
return 1`

export async function POST(req: Request) {
  if (!usageConfigured()) return status(204)
  if (req.headers.get('sec-fetch-site') === 'cross-site') return status(403)
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return status(415)
  const body = await boundedJson(req,512) as Record<string,unknown> | null
  if (!body || Object.keys(body).length !== 3 || body.version !== STUDY_VERSION || !STUDY_SITES.includes(body.site as SiteId)) return status(400)
  const cells = studyCells(body.group)
  if (!cells) return status(400)
  const { month, monthExpiry } = usagePeriods()
  try {
    await redis(['EVAL',increment,1,studyKey(month,body.site as SiteId),monthExpiry,...cells])
    return status(204)
  } catch { return status(503) }
}
