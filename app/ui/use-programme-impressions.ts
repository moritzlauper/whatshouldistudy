'use client'
import { useEffect, useRef } from 'react'
import type { Programme } from '@/lib/programmes.ts'
import type { Results } from '@/lib/engine/types.ts'
import type { Placement } from '@/lib/programme-impressions.ts'
import { resultProfile } from '@/lib/product-measure.ts'
import { USAGE_STATS } from '@/lib/usage-stats.ts'
import { withBase } from '@/lib/site.ts'
import { useSite } from './site-context.tsx'

/** One count per profile/programme/place in each mounted list. Expanding five to ten adds five. */
export function useProgrammeImpressions(results: Results | null, placement: Placement, visible: Programme[], offset: number, token: string | null) {
  const { site } = useSite()
  const seen = useRef(new Set<string>())
  useEffect(() => {
    if (!USAGE_STATS || !results || !visible.length) return
    const profile = resultProfile(results)
    const basis = profile?.basis ?? (results.riasec.from.includes('questionnaire') ? 'questionnaire' : 'data')
    const code = profile?.code ?? 'unknown'
    const groups = new Map<string, Array<{ id: string; rank: number; key: string }>>()
    visible.forEach((p,i) => {
      if (p.level !== 'bachelor' && p.level !== 'master') return
      const rank = offset + i + 1
      const key = JSON.stringify([site,basis,code,p.country,p.id,rank])
      if (seen.current.has(key)) return
      seen.current.add(key)
      const group = groups.get(p.country) ?? []
      group.push({ id: p.id, rank, key })
      groups.set(p.country,group)
    })
    for (const [country,group] of groups) {
      void fetch(withBase('/api/programme-impressions'), {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ site, country, basis, code, placement, items: group.map(({ id,rank }) => ({ id,rank })) }),
      }).catch(() => {})
    }
  }, [site,results,placement,visible,offset,token])
}
