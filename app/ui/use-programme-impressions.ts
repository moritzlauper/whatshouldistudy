'use client'
import { useEffect, useRef } from 'react'
import type { Programme } from '@/lib/programmes.ts'
import type { Results } from '@/lib/engine/types.ts'
import { IMPRESSIONS_VERSION } from '@/lib/programme-impressions.ts'
import type { Placement } from '@/lib/programme-impressions.ts'
import { resultProfile } from '@/lib/product-measure.ts'
import { USAGE_STATS } from '@/lib/usage-stats.ts'
import { usageOptedOut } from '@/lib/usage-optout.ts'
import { withBase } from '@/lib/site.ts'
import { useSite } from './site-context.tsx'

/**
 * Each place counts once per mounted list, for the first programme shown there. Later reorders
 * (personal comparison, a stored analysis) add nothing, and filtered lists are not counted at all,
 * so the counts describe the unfiltered ranking per result view. Expanding five to ten, or another
 * explorer page, adds the new places. Pass null results while the order is not final yet.
 */
export function useProgrammeImpressions(results: Results | null, placement: Placement, visible: Programme[], offset: number, token: string | null, filtered: boolean) {
  const { site } = useSite()
  const seen = useRef(new Set<string>())
  useEffect(() => {
    if (!USAGE_STATS || !results || !visible.length || filtered || usageOptedOut()) return
    const profile = resultProfile(results)
    const basis = profile?.basis ?? (results.riasec.from.includes('questionnaire') ? 'questionnaire' : 'data')
    const code = profile?.code ?? 'unknown'
    const groups = new Map<string, Array<{ id: string; rank: number }>>()
    visible.forEach((p,i) => {
      const rank = offset + i + 1
      const key = JSON.stringify([site,basis,code,rank])
      if (seen.current.has(key)) return
      seen.current.add(key)
      if (p.level !== 'bachelor' && p.level !== 'master') return
      const group = groups.get(p.country) ?? []
      group.push({ id: p.id, rank })
      groups.set(p.country,group)
    })
    for (const [country,group] of groups) {
      void fetch(withBase('/api/programme-impressions'), {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ version: IMPRESSIONS_VERSION, site, country, basis, code, placement, items: group }),
      }).catch(() => {})
    }
  }, [site,results,placement,visible,offset,token,filtered])
}
