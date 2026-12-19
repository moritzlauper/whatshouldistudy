import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { BASE_PATH, frItHosts, siteUrl } from '@/lib/site.ts'
import { CH_FR_IT_URL } from '@/lib/site/config.ts'
import { getMeta } from '@/lib/server/data.ts'
import { sitemapFiles } from '@/lib/site/sitemaps.ts'
import { HEAVY_BOTS } from '@/lib/site/bots.ts'

const LOCAL_PRIVATE = ['/callback/', '/resultat', '/freigeschaltet']

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = ((await headers()).get('host') ?? '').split(':')[0]
  const disallow = [`${BASE_PATH}/api/`, ...['', '/fr', '/it'].flatMap((lang) => LOCAL_PRIVATE.map((p) => `${BASE_PATH}${lang}${p}`))]
  const sitemap = frItHosts().includes(host.toLowerCase()) ? `${CH_FR_IT_URL}/sitemap.xml` : siteUrl('ch', '/sitemap.xml')
  // The programme pages have sitemaps of their own, next to the main one.
  const { meta, sample } = await getMeta()
  const programmes = sample ? [] : sitemapFiles(host, (cc) => (meta?.byCountry?.[cc]?.programmes ?? 0) + (meta?.byCountry?.[cc]?.continuing ?? 0)).map((f) => sitemap.replace(/\/sitemap\.xml$/, `/sitemaps/${f}`))
  return { rules: [{ userAgent: HEAVY_BOTS, disallow: '/' }, { userAgent: '*', allow: '/', disallow }], sitemap: [sitemap, ...programmes] }
}
