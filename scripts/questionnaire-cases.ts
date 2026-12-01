import { validMonth } from '../lib/usage-stats.ts'

/** JSON Lines on stdout, one consented case per line. Diagnostics go to stderr. */
async function main() {
  const month = process.argv[2] ?? new Date().toISOString().slice(0,7)
  const base = process.env.USAGE_REPORT_URL
  const token = process.env.USAGE_ADMIN_TOKEN
  if (!validMonth(month) || !base || !token) throw new Error('Set USAGE_REPORT_URL and USAGE_ADMIN_TOKEN and supply YYYY-MM.')
  const url = new URL(base.replace(/\/$/,'') + '/api/questionnaire-cases')
  if (url.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('Use HTTPS.')
  url.searchParams.set('month',month)
  const headers: Record<string,string> = { Authorization: 'Bearer ' + token }
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) headers['x-vercel-protection-bypass'] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  const seen = new Set<string>()
  let cursor = '0'
  do {
    url.searchParams.set('cursor',cursor)
    const res = await fetch(url,{ headers, redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('Case export failed (HTTP ' + res.status + ').')
    const page = await res.json()
    if (page.month !== month || !Array.isArray(page.cases) || typeof page.cursor !== 'string' || !/^\d+$/.test(page.cursor)) throw new Error('Unexpected case export format.')
    for (const row of page.cases) {
      if (seen.has(row.id)) continue
      seen.add(row.id)
      console.log(JSON.stringify({ month, ...row }))
    }
    cursor = page.cursor
  } while (cursor !== '0')
  console.error(seen.size + ' submitted cases in ' + month + '.')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
