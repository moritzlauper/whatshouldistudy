import type { Programme } from './programmes.ts'
import type { Preferences } from './engine/types.ts'

/**
 * Countries the site knows by name, with the fee category rules used to show
 * what a programme costs *you*. Typical public tuition is per year, approximate,
 * and only shown where we have no programme-level fee.
 */

export type Region = 'eu' | 'eea' | 'ch' | 'uk' | 'us' | 'other'

export interface CountryInfo {
  name: string
  region: Region
  currency: string
  /** Typical public university tuition per year, approximate. */
  typicalTuition?: string
  /** Programme-level data available from an official source. */
  programmeData?: boolean
}

export const COUNTRIES: Record<string, CountryInfo> = {
  CH: { name: 'Switzerland', region: 'ch', currency: 'CHF', typicalTuition: 'CHF 1,000–4,000/yr at public universities', programmeData: true },
}

export function countryName(code: string): string {
  return COUNTRIES[code]?.name ?? code
}

export function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return ''
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)))
}

/** The fee that applies to a student from `origin` for this programme. */
export function feeFor(p: Programme, origin: Preferences['origin']): { amount: number; currency: string; estimated: boolean } | null {
  const t = p.tuition
  if (!t) return null
  if (p.country !== 'CH') return null
  const amount = origin === 'ch' ? t.domestic : (t.international ?? t.domestic)
  if (amount === undefined) return null
  return { amount, currency: t.currency, estimated: !!t.estimated }
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${Math.round(amount).toLocaleString('en')} ${currency}`
  }
}
