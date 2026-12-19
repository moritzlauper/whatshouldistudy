import { siteUrl } from '../site.ts'
import { SITES, isChFrIt, routes } from './config.ts'
import type { Locale, Routes, SiteId } from './config.ts'

/**
 * The language switch: from the page the browser shows to the same page in
 * another language version. Client-safe, so it takes the field ids instead of
 * importing the taxonomy.
 */

export type Version = { site: SiteId; locale: Locale }
type Page = (r: Routes) => string

function pages(fieldIds: readonly string[], country?: string): Page[] {
  // A country site's catalogue pages are about its own country, on the global site too.
  const catalogue: Page[] = country ? [(r) => r.country(country), ...fieldIds.map((id): Page => (r) => r.countryField(country, id))] : []
  return [
    ...catalogue,
    (r) => r.home,
    (r) => r.start,
    (r) => r.results,
    (r) => r.work,
    (r) => r.how,
    (r) => r.professional,
    (r) => r.counselling,
    (r) => r.fields,
    ...fieldIds.map((id): Page => (r) => r.field(id)),
    (r) => r.teachers,
    (r) => r.orgs,
    (r) => r.orgWelcome,
    (r) => r.unlocked,
    (r) => r.privacy,
    (r) => r.terms,
    (r) => r.imprint,
  ]
}

/** Link to the page at `path` in another version: relative on the same domain, absolute across domains. */
export function switchHref(from: Version & { base: string }, to: Version, path: string, fieldIds: readonly string[], local = false): string {
  const page = pages(fieldIds, SITES.ch.country).find((p) => p(routes(from.site, from.base, from.locale)) === path) ?? ((r: Routes) => r.home)
  const p = page(routes('ch', '', to.locale))
  return !local && isChFrIt(from.locale) !== isChFrIt(to.locale) ? siteUrl('ch', p) : p
}
