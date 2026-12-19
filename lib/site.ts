import { CH_FR_IT_URL, LOCAL_SITES, SITES } from './site/config.ts'
import type { LocalSiteId, SiteId } from './site/config.ts'

export const SITE_NAME = 'wasstudieren'
/** Canonical German-language origin. */
export const SITE_URL = SITES.ch.domainUrl
/** Path prefix of the whole app (next.config.ts basePath), empty at the domain root. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
/** Where the code lives. The site is open source (MIT). */
export const SOURCE_URL = (process.env.NEXT_PUBLIC_SOURCE_URL || 'https://github.com/moritzlauper/whatshouldistudy').replace(/\/$/, '')
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'team@whatshouldistudy.com'

/** A path inside the app as the browser must request it (fetch, plain links). next/link adds it by itself. */
export function withBase(path: string): string {
  return `${BASE_PATH}${path}`
}

/** Absolute public address of a page of a site, for canonical links, the sitemap and links between domains. */
export function siteUrl(site: SiteId, path = ''): string {
  const origin = /^\/(?:fr|it)(?:\/|$)/.test(path) ? CH_FR_IT_URL : SITE_URL
  return `${origin}${BASE_PATH}${path || '/'}`
}

/** The host of a URL, with and without www. */
function urlHosts(url: string): string[] {
  if (!url) return []
  try {
    const h = new URL(url).hostname.toLowerCase()
    return [h, h.startsWith('www.') ? h.slice(4) : `www.${h}`]
  } catch {
    // Ignore a malformed URL.
    return []
  }
}

/** The host of a country site's own domain (NEXT_PUBLIC_XX_URL), with and without www. */
export const domainHosts = (site: LocalSiteId) => urlHosts(SITES.ch.domainUrl)
/** The host of the Swiss French and Italian versions' domain (NEXT_PUBLIC_CH_FR_IT_URL). */
export const frItHosts = () => urlHosts(CH_FR_IT_URL)

/** Swiss domains, including their www forms. */
export function hostsFor(site: LocalSiteId): string[] {
  const hosts = [...domainHosts(site), ...(site === 'ch' ? frItHosts() : [])]
  return [...new Set(hosts.map((h) => h.trim().toLowerCase()).filter(Boolean))]
}

export function siteForHost(host: string): LocalSiteId | null {
  const h = host.split(':')[0].toLowerCase()
  return LOCAL_SITES.find((s) => hostsFor(s).includes(h)) ?? null
}
