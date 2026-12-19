import { NextResponse } from 'next/server.js'
import type { NextRequest } from 'next/server.js'
import { CH_FR_IT_URL, CH_LANGUAGES, SITES } from './lib/site/config.ts'
import { domainHosts, frItHosts, siteForHost } from './lib/site.ts'
import { FIELD_SLUG_DE } from './lib/site/slugs-de.ts'
import { isHeavyBot } from './lib/site/bots.ts'

/** Route the two Swiss domains to the Swiss language pages. */

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)
const rest = (path: string, prefix: string) => path.slice(prefix.length)

/** The field pages of the country sites moved from the English id (/faecher/computer-science) to a German address. */
function movedField(path: string): string | null {
  const id = /^\/faecher\/([^/]+)\/?$/.exec(path)?.[1]
  const slug = id ? FIELD_SLUG_DE[id] : undefined
  return slug && slug !== id ? `/faecher/${slug}` : null
}
/** The first of German, French and Italian the browser asks for; French when none. */
function swissLanguage(req: NextRequest): 'de' | 'fr' | 'it' {
  for (const part of (req.headers.get('accept-language') ?? '').split(',')) {
    const lang = part.trim().slice(0, 2).toLowerCase()
    if (lang === 'de' || lang === 'fr' || lang === 'it') return lang
  }
  return 'fr'
}
const redirectTo = (url: NextRequest['nextUrl'], pathname: string) => {
  const to = url.clone()
  to.pathname = pathname
  return NextResponse.redirect(to, 308)
}

export function proxy(req: NextRequest) {
  // SEO analysis tools get no page: they crawl ~200,000 programme pages and bring no visitors.
  if (isHeavyBot(req.headers.get('user-agent'))) return new NextResponse(null, { status: 403 })
  const url = req.nextUrl
  const path = url.pathname
  const host = (req.headers.get('host') ?? url.host).toLowerCase().replace(/:\d+$/, '')
  const devHost = ['localhost', '127.0.0.1', '[::1]'].includes(host)
  if (!siteForHost(host) && !devHost) return new NextResponse(null, { status: 404 })
  if (under(path, '/api') || under(path, '/_next') || path.includes('.')) return NextResponse.next()

  const c = SITES.ch
  const frIt = CH_LANGUAGES.some((l) => under(path, `/${l}`))
  if (frItHosts().includes(host)) {
    // Older result-page checkouts omitted the locale. Keep their paid return
    // on the French/Italian origin where the buyer's browser profile lives.
    if (path === '/freigeschaltet' && url.searchParams.has('session_id')) {
      const lang = swissLanguage(req)
      if (lang !== 'de') {
        const to = url.clone()
        to.pathname = `/${lang}/freigeschaltet`
        return NextResponse.redirect(to, 307)
      }
    }
    // The German pages live on the Swiss domain. Sign-ins come back to the domain they started on, whose storage holds the verifier.
    if (path === '/') {
      // Temporary (307): the answer depends on the browser's language.
      const lang = swissLanguage(req)
      if (lang === 'de' && c.domainUrl) return NextResponse.redirect(`${c.domainUrl}/${url.search}`, 307)
      const to = url.clone()
      to.pathname = `/${lang === 'de' ? 'fr' : lang}`
      return NextResponse.redirect(to, 307)
    }
    if (!frIt && !under(path, '/callback') && c.domainUrl) return NextResponse.redirect(`${c.domainUrl}${path}${url.search}`, 308)
  } else {
    if (!devHost && !domainHosts('ch').includes(host)) return NextResponse.redirect(`${c.domainUrl}${path}${url.search}`, 308)
    if (!devHost && frIt && CH_FR_IT_URL) return NextResponse.redirect(`${CH_FR_IT_URL}${path}${url.search}`, 308)
  }
  // The Swiss site's French and Italian versions are mounts of their own.
  if (frIt) return NextResponse.next()
  for (const prefix of [`/${c.mount}`, `/${c.domainMount}`]) {
    if (under(path, prefix)) return redirectTo(url, rest(path, prefix) || '/')
  }
  const moved = movedField(path)
  if (moved) return redirectTo(url, moved)
  return NextResponse.next()
}

export const config = {
  matcher: '/:path*',
}
