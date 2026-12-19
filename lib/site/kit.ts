import { SITES, routes, siteConf } from './config.ts'
import type { Locale, LocalSiteId, SiteId } from './config.ts'
import { dict } from './dict.ts'

/** Everything a view needs to render for one site. */
export function kit(site: SiteId, base: string, locale = SITES.ch.locale) {
  const conf = siteConf(site, locale)
  return { site, base, conf, locale, intl: locale, t: dict(locale), r: routes(site, base, locale) }
}

export type Kit = ReturnType<typeof kit>

export const ALL_MOUNTS = ['ch-site', 'fr', 'it']

export function mountInfo(mount: string): { site: LocalSiteId; base: string; locale: Locale } {
  if (!ALL_MOUNTS.includes(mount)) throw new Error(`Unknown mount ${mount}`)
  return { site: 'ch', base: '', locale: mount === 'fr' ? 'fr-CH' : mount === 'it' ? 'it-CH' : 'de-CH' }
}
