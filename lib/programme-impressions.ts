import { PROFILE_BASES, PROFILE_CODES } from './usage-stats.ts'
import type { CatalogueEntry } from './programmes.ts'

export type Placement = 'top' | 'explorer'
export interface ProgrammeImpressions {
  site: string; country: string; basis: string; code: string; placement: Placement
  items: Array<{ id: string; rank: number }>
}

export function validImpressions(x: unknown): x is ProgrammeImpressions {
  if (!x || typeof x !== 'object') return false
  const v = x as ProgrammeImpressions
  if (!['ch','de','at','global'].includes(v.site) || typeof v.country !== 'string' || !/^[A-Z]{2}$/.test(v.country)) return false
  if (!(PROFILE_BASES as readonly string[]).includes(v.basis) || !(v.code === 'unknown' || PROFILE_CODES.includes(v.code))) return false
  if (v.placement !== 'top' && v.placement !== 'explorer') return false
  const limit = v.placement === 'top' ? 60 : 10
  if (!Array.isArray(v.items) || !v.items.length || v.items.length > limit) return false
  return v.items.every(p => p && typeof p.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(p.id) && Number.isSafeInteger(p.rank) && p.rank > 0 && p.rank <= (v.placement === 'top' ? 60 : 1000000))
    && new Set(v.items.map(p => p.rank)).size === v.items.length && new Set(v.items.map(p => p.id)).size === v.items.length
}

export function impressionCounters(v: ProgrammeImpressions, catalogue: CatalogueEntry[]): string[] {
  const ranks = new Map(v.items.map(p => [p.id,p.rank]))
  return catalogue.filter(p => ranks.has(p.id) && (p.level === 'bachelor' || p.level === 'master')).map(p => JSON.stringify({
    kind: 'programme-rank', site: v.site, country: v.country, basis: v.basis, code: v.code, placement: v.placement,
    rank: ranks.get(p.id), id: p.id, level: p.level, name: p.name, institution: p.institution,
  }))
}
